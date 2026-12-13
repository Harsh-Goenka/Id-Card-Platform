/* eslint-disable react-refresh/only-export-components */
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import { useEditor } from "./EditorContext";
import { saveAssetInfo } from "../services/project.service";
import {
  getMeta,
  getPhoto,
  getTemplate,
  requestPersistentStorage,
} from "../lib/storage/localProjectStore";
import {
  importPhotos,
  importSpreadsheet,
  importTemplate,
  installSampleAssets,
  SAMPLE_TEMPLATE,
} from "../lib/assets/importAssets";
import { cellText, photoKey } from "../lib/render/cardRenderer";
import { fontsInLayout, loadFonts } from "../lib/render/fonts";
import { getCanvasPixelSize } from "../utils/canvas";

const ProjectAssetsContext = createContext(null);

const decode = (blob) => createImageBitmap(blob);

const EMPTY_PHOTOS = new Map();

/** Summary the server keeps (no file contents). */
const serverInfo = (meta) => ({
  excel: {
    uploaded: Boolean(meta.excel),
    originalName: meta.excel?.name || "",
    headers: meta.excel?.headers || [],
    rowCount: meta.excel?.rows?.length || 0,
  },
  photos: {
    uploaded: Boolean(meta.photos),
    count: meta.photos?.count || 0,
  },
  template: {
    front: { uploaded: Boolean(meta.template?.front), originalName: meta.template?.front?.name || "" },
    back: { uploaded: Boolean(meta.template?.back), originalName: meta.template?.back?.name || "" },
  },
});

/** Decoded template image for one side, reloaded when the file changes. */
function useTemplateImage(projectId, side, meta) {
  const [loaded, setLoaded] = useState({ key: null, image: null });
  const info = meta?.template?.[side];
  const key = info?.name ? `${projectId}:${side}:${info.name}:${info.savedAt || ""}` : null;

  useEffect(() => {
    if (!key) {
      return undefined;
    }

    let cancelled = false;

    getTemplate(projectId, side)
      .then((blob) => (blob ? decode(blob) : null))
      .then((image) => {
        if (cancelled) {
          image?.close();
          return;
        }

        // Free the old image only once the new one replaces it, so the
        // canvas never draws a closed bitmap.
        setLoaded((previous) => {
          if (previous.image && previous.image !== image) {
            previous.image.close();
          }
          return { key, image };
        });
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [projectId, side, key]);

  return key && loaded.key === key ? loaded.image : null;
}

export function ProjectAssetsProvider({ children }) {
  const { project, setProject, objects } = useEditor();
  const projectId = project?._id;

  const [meta, setMeta] = useState(null);
  const [status, setStatus] = useState("loading");
  const [previewIndex, setPreviewIndex] = useState(0);
  const [loadedPhotos, setLoadedPhotos] = useState({ key: null, photos: new Map() });
  const [fontsVersion, setFontsVersion] = useState(0);

  const cardPixels = useMemo(
    () => (project ? getCanvasPixelSize(project) : { width: 0, height: 0 }),
    [project]
  );

  const cardPixelsRef = useRef(cardPixels);
  useEffect(() => {
    cardPixelsRef.current = cardPixels;
  }, [cardPixels]);

  const isSample = Boolean(project?.isSample);

  /* ----- Load this device's files for the project ----- */

  useEffect(() => {
    if (!projectId) {
      return undefined;
    }

    let cancelled = false;

    const load = async () => {
      setStatus("loading");

      try {
        let current = await getMeta(projectId);

        if (isSample && (!current.excel || !current.photos || !current.template.front)) {
          await installSampleAssets(projectId, cardPixelsRef.current);
          current = await getMeta(projectId);
        }

        if (isSample && current.template.front?.name !== SAMPLE_TEMPLATE) {
          // The sample was updated since this device saved it: reload all its files.
          await installSampleAssets(projectId, cardPixelsRef.current);
          current = await getMeta(projectId);
        }

        if (!cancelled) {
          setMeta(current);
          setStatus("ready");
        }
      } catch (error) {
        console.error(error);

        if (!cancelled) {
          setStatus("error");
        }
      }
    };

    load();
    requestPersistentStorage();

    return () => {
      cancelled = true;
    };
  }, [projectId, isSample]);

  /* ----- Template backgrounds (front and back) ----- */

  const front = useTemplateImage(projectId, "front", meta);
  const back = useTemplateImage(projectId, "back", meta);
  const backgrounds = useMemo(() => ({ front, back }), [front, back]);

  /* ----- Fonts used in the design ----- */

  const fontKey = fontsInLayout(objects).sort().join("|");

  useEffect(() => {
    loadFonts(fontKey.split("|").filter(Boolean), document.fonts).then(() =>
      setFontsVersion((version) => version + 1)
    );
  }, [fontKey]);

  /* ----- Preview row ----- */

  const rows = meta?.excel?.rows;
  const rowCount = rows?.length || 0;
  const safeIndex = rowCount ? Math.min(previewIndex, rowCount - 1) : 0;
  const previewRecord = rowCount ? rows[safeIndex] : null;

  const photoKeys = objects
    .filter((object) => object.type === "image" && object.binding)
    .map((object) => `${object.id}=${photoKey(cellText(previewRecord, object.binding))}`)
    .join("|");

  const photosSavedAt = meta?.photos?.savedAt;
  const previewKey = `${photoKeys}@${photosSavedAt || ""}`;
  const previewPhotos = loadedPhotos.key === previewKey ? loadedPhotos.photos : EMPTY_PHOTOS;

  useEffect(() => {
    if (!projectId || !photoKeys) {
      return undefined;
    }

    let cancelled = false;

    Promise.all(
      photoKeys.split("|").map(async (pair) => {
        const [objectId, key] = pair.split("=");
        const blob = key ? await getPhoto(projectId, key) : null;
        const image = blob ? await decode(blob).catch(() => null) : null;

        return [objectId, image];
      })
    ).then((entries) => {
      if (cancelled) {
        entries.forEach(([, image]) => image?.close());
        return;
      }

      setLoadedPhotos((previous) => {
        previous.photos.forEach((image) => image?.close());
        return { key: previewKey, photos: new Map(entries) };
      });
    });

    return () => {
      cancelled = true;
    };
  }, [projectId, photoKeys, previewKey]);

  /* ----- Importing files ----- */

  const afterImport = useCallback(
    async (nextMeta) => {
      setMeta(nextMeta);

      // Only names, column headers and counts go to the server.
      const info = serverInfo(nextMeta);
      setProject((previous) =>
        previous
          ? {
              ...previous,
              excel: { ...previous.excel, ...info.excel },
              photos: { ...previous.photos, ...info.photos },
              template: {
                front: { ...previous.template?.front, ...info.template.front },
                back: { ...previous.template?.back, ...info.template.back },
              },
            }
          : previous
      );

      if (!isSample) {
        await saveAssetInfo(projectId, info).catch(() => {});
      }
    },
    [projectId, isSample, setProject]
  );

  const addSpreadsheet = useCallback(
    async (file, choice) => {
      const result = await importSpreadsheet(projectId, file, choice);
      setPreviewIndex(0);
      await afterImport(await getMeta(projectId));
      return result;
    },
    [projectId, afterImport]
  );

  const addPhotos = useCallback(
    async (files, onProgress) => {
      const result = await importPhotos(projectId, files, onProgress);
      await afterImport(await getMeta(projectId));
      return result;
    },
    [projectId, afterImport]
  );

  const addTemplate = useCallback(
    async (side, file) => {
      const result = await importTemplate(projectId, side, file, cardPixelsRef.current);
      const next = await getMeta(projectId);
      next.template[side] = { ...next.template[side], savedAt: Date.now() };
      await afterImport(next);
      return result;
    },
    [projectId, afterImport]
  );

  /** How many rows have a photo for every linked image box. */
  const photoKeysList = meta?.photos?.keys;

  const photoMatch = useMemo(() => {
    const imageColumns = objects
      .filter((object) => object.type === "image" && object.binding)
      .map((object) => object.binding);

    if (!rows || !photoKeysList || imageColumns.length === 0) {
      return null;
    }

    const available = new Set(photoKeysList);
    const missing = rows.filter((row) =>
      imageColumns.some((column) => !available.has(photoKey(cellText(row, column))))
    );

    return {
      matched: rows.length - missing.length,
      total: rows.length,
      examples: missing.slice(0, 3).map((row) => cellText(row, imageColumns[0]) || "(empty)"),
    };
  }, [objects, rows, photoKeysList]);

  const value = {
    status,
    meta,
    cardPixels,
    background: front,
    backgrounds,
    fontsVersion,
    rowCount,
    previewIndex: safeIndex,
    setPreviewIndex,
    previewRecord,
    previewPhotos,
    photoMatch,
    addSpreadsheet,
    addPhotos,
    addTemplate,
  };

  return (
    <ProjectAssetsContext.Provider value={value}>
      {children}
    </ProjectAssetsContext.Provider>
  );
}

export const useProjectAssets = () => useContext(ProjectAssetsContext);
