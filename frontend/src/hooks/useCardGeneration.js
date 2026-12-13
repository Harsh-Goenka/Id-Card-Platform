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
import { objectsOnSide } from "../lib/render/cardRenderer";

const IDLE = { phase: "idle", done: 0, total: 0, missingPhotos: 0, badCodes: 0 };

/** Card size in millimetres, whatever unit the project uses. */
export const cardSizeMm = (card) => ({
  widthMm: card.unit === "inch" ? card.width * 25.4 : card.width,
  heightMm: card.unit === "inch" ? card.height * 25.4 : card.height,
});

const fileNameFor = (name, range) =>
  `${(name || "id-cards").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "id"}-cards${
    range ? `-rows-${range.from}-${range.to}` : ""
  }.zip`;

/** Runs card generation in the browser and tracks its progress. */
export default function useCardGeneration() {
  const { project, objects, twoSided, savePrintSettings } = useEditor();
  const { meta, cardPixels } = useProjectAssets();
  const [state, setState] = useState(IDLE);
  const controllerRef = useRef(null);
  const frameRef = useRef(0);

  /** Checks there is something to generate; shows why not. */
  const canGenerate = useCallback(() => {
    if (!meta?.excel?.rows?.length) {
      toast.error("Add a spreadsheet first: it holds one row per card.");
      return false;
    }

    if (objects.length === 0) {
      toast.error("Add at least one box to the card.");
      return false;
    }

    return true;
  }, [meta, objects]);

  /** range: { from, to } spreadsheet rows (1-based, inclusive), or null for all. */
  const start = useCallback(async (print, range = null) => {
    if (!canGenerate()) {
      return;
    }

    // Must run straight from the click, before any other await.
    const destination = await chooseDestination(fileNameFor(project.name, range));

    if (!destination) {
      return false;
    }

    savePrintSettings(print);

    const controller = new AbortController();
    controllerRef.current = controller;

    const allRows = (await getMeta(project._id)).excel.rows;
    const from = range ? Math.max(1, Math.min(range.from, allRows.length)) : 1;
    const to = range ? Math.max(from, Math.min(range.to, allRows.length)) : allRows.length;
    const rows = allRows.slice(from - 1, to);
    const sideNames = twoSided ? ["front", "back"] : ["front"];
    const sides = await Promise.all(
      sideNames.map(async (name) => ({
        name,
        objects: objectsOnSide(objects, name),
        template: await getTemplate(project._id, name),
      }))
    );
    const startedAt = performance.now();

    setState({ ...IDLE, phase: "rendering", total: rows.length, startedAt, sides: sides.length });

    try {
      const result = await generateCards({
        project: { id: project._id, name: project.name },
        card: {
          width: cardPixels.width,
          height: cardPixels.height,
          dpi: project.card.dpi,
          ...cardSizeMm(project.card),
        },
        sides,
        rows,
        firstNumber: from,
        print,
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
        badCodes: result.badCodes,
        sides: sides.length,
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
    return true;
  }, [canGenerate, objects, project, cardPixels, twoSided, savePrintSettings]);

  const cancel = useCallback(() => controllerRef.current?.abort(), []);
  const close = useCallback(() => setState(IDLE), []);

  return {
    state,
    start,
    canGenerate,
    cancel,
    close,
    active: ["rendering", "finishing"].includes(state.phase),
  };
}
