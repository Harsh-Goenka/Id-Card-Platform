import { useCallback, useRef, useState } from "react";
import { toast } from "sonner";

import { useEditor } from "../context/EditorContext";
import { useProjectAssets } from "../context/ProjectAssetsContext";
import { getMeta, getTemplate } from "../lib/storage/localProjectStore";
import {
  GenerationCancelled,
  chooseDestination,
  generateCards,
} from "../lib/generator/generateCards";

const IDLE = { phase: "idle", done: 0, total: 0, missingPhotos: 0 };

const fileNameFor = (name) =>
  `${(name || "id-cards").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "id"}-cards.zip`;

/** Runs card generation in the browser and tracks its progress. */
export default function useCardGeneration() {
  const { project, objects } = useEditor();
  const { meta, cardPixels } = useProjectAssets();
  const [state, setState] = useState(IDLE);
  const controllerRef = useRef(null);
  const frameRef = useRef(0);

  const start = useCallback(async () => {
    if (!meta?.excel?.rows?.length) {
      toast.error("Add a spreadsheet first: it holds one row per card.");
      return;
    }

    if (objects.length === 0) {
      toast.error("Add at least one text or photo box to the card.");
      return;
    }

    // Must run straight from the click, before any other await.
    const destination = await chooseDestination(fileNameFor(project.name));

    if (!destination) {
      return;
    }

    const controller = new AbortController();
    controllerRef.current = controller;

    const { rows } = (await getMeta(project._id)).excel;
    const template = await getTemplate(project._id, "front");
    const startedAt = performance.now();

    setState({ phase: "rendering", done: 0, total: rows.length, missingPhotos: 0, startedAt });

    try {
      const result = await generateCards({
        project: { id: project._id, name: project.name },
        card: {
          width: cardPixels.width,
          height: cardPixels.height,
          widthMm: project.card.unit === "inch" ? project.card.width * 25.4 : project.card.width,
          heightMm: project.card.unit === "inch" ? project.card.height * 25.4 : project.card.height,
        },
        objects,
        rows,
        template,
        destination,
        signal: controller.signal,
        onProgress: (progress) => {
          // At most one re-render per frame, however fast cards finish.
          cancelAnimationFrame(frameRef.current);
          frameRef.current = requestAnimationFrame(() =>
            setState((previous) => ({
              ...previous,
              ...progress,
              elapsed: (performance.now() - startedAt) / 1000,
              phase: progress.done === progress.total ? "finishing" : "rendering",
            }))
          );
        },
      });

      cancelAnimationFrame(frameRef.current);
      setState({
        phase: "done",
        done: result.total,
        total: result.total,
        missingPhotos: result.missingPhotos,
        seconds: (performance.now() - startedAt) / 1000,
        savedTo: destination.kind === "file" ? destination.handle.name : null,
      });
    } catch (error) {
      cancelAnimationFrame(frameRef.current);

      if (error instanceof GenerationCancelled) {
        setState(IDLE);
        toast("Generation cancelled. Nothing was saved.");
        return;
      }

      console.error(error);
      setState({
        ...IDLE,
        phase: "error",
        message:
          error?.name === "QuotaExceededError"
            ? "Your device ran out of storage space. Free up some space, or generate in smaller batches."
            : "Something went wrong while generating. Your design is safe: try again, and if it keeps failing, reload the page.",
      });
    } finally {
      controllerRef.current = null;
    }
  }, [meta, objects, project, cardPixels]);

  const cancel = useCallback(() => controllerRef.current?.abort(), []);
  const close = useCallback(() => setState(IDLE), []);

  return { state, start, cancel, close, active: ["rendering", "finishing"].includes(state.phase) };
}
