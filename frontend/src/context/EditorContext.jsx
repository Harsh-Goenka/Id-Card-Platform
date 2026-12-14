/* eslint-disable react-refresh/only-export-components */
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";

import { saveLayout, saveProjectSettings } from "../services/project.service";

const EditorContext = createContext();

export const EditorProvider = ({ children }) => {
  const [project, setProject] = useState(null);
  const [selectedObjectId, setSelectedObjectId] = useState(null);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [clipboardObject, setClipboardObject] = useState(null);
  const [activeSide, setActiveSide] = useState("front");
  const timer = useRef(null);
  // Every edit raises `edits`; a finished save records the number it sent.
  // Unequal numbers mean something on screen hasn't been saved yet.
  const edits = useRef(0);
  const savedEdits = useRef(0);
  const saveJob = useRef(null);
  const latestProject = useRef(null);
  const objects = project?.layout?.objects ?? [];
  const twoSided = project?.card?.sides === "double";
  // New boxes go on the side being edited.
  const currentSide = twoSided ? activeSide : "front";

  const markEdited = () => {
    edits.current += 1;
    setDirty(true);
  };

  const updateProject = (callback) => {
    setProject((previous) => {
      if (!previous) return previous;
      return callback(previous);
    });
  };

  const addObject = (input) => {
    const object = { ...input, side: input.side || currentSide };
    updateProject((previous) => ({
      ...previous,
      layout: {
        ...previous.layout,
        objects: [
          ...previous.layout.objects,
          object,
        ],
      },
    }));
    markEdited();
    setSelectedObjectId(object.id);
  };

  /**
   * Adds several boxes to one side at once (auto layout). With `replace`,
   * the boxes already on that side are removed first.
   */
  const placeObjects = (newObjects, { side = currentSide, replace = false } = {}) => {
    updateProject((previous) => ({
      ...previous,
      layout: {
        ...previous.layout,
        objects: [
          ...(replace
            ? previous.layout.objects.filter((object) => (object.side || "front") !== side)
            : previous.layout.objects),
          ...newObjects.map((object) => ({ ...object, side })),
        ],
      },
    }));
    markEdited();
    setSelectedObjectId(null);
  };

  /** Selects a box and makes its side the active one. */
  const selectObject = (id) => {
    setSelectedObjectId(id);
    const object = objects.find((item) => item.id === id);

    if (object) {
      setActiveSide(object.side || "front");
    }
  };

  /** Turns the back side on or off, and saves it. */
  const setSides = async (sides) => {
    const previous = project.card.sides || "single";
    updateProject((current) => ({ ...current, card: { ...current.card, sides } }));

    if (sides === "single") {
      setActiveSide("front");
    }

    try {
      await saveProjectSettings(project._id, { sides });
    } catch (error) {
      updateProject((current) => ({ ...current, card: { ...current.card, sides: previous } }));
      throw error;
    }
  };

  /** Remembers print settings for next time (best effort). */
  const savePrintSettings = (print) => {
    updateProject((current) => ({ ...current, print }));
    return saveProjectSettings(project._id, { print }).catch(() => {});
  };

  const updateObject = (id, updates) => {
    updateProject((previous) => ({
      ...previous,
      layout: {
        ...previous.layout,
        objects: previous.layout.objects.map((object) =>
          object.id === id
            ? {
                ...object,
                ...updates,
              }
            : object
        ),
      },
    }));
    markEdited();
  };

  const deleteSelectedObject = () => {
    if (!selectedObjectId) return;
    updateProject((previous) => ({
      ...previous,
      layout: {
        ...previous.layout,
        objects: previous.layout.objects.filter((object) =>
          object.id !== selectedObjectId
        ),
      },
    }));
    markEdited();
    setSelectedObjectId(null);
  };

  const clearSelection = () => {
    setSelectedObjectId(null);
  };

  const copySelectedObject = () => {
    if (!selectedObjectId) {
      return;
    }
    const object = objects.find(object => object.id === selectedObjectId);
    if (!object) {
      return;
    }
    setClipboardObject(structuredClone(object));
  };

  const pasteClipboard = () => {
    if (!clipboardObject) {
      return;
    }
    const object = structuredClone(clipboardObject);
    object.id = crypto.randomUUID();
    object.x += 15;
    object.y += 15;
    // Paste onto the side being edited, so boxes can be copied front to back.
    object.side = currentSide;
    addObject(object);
  };

  const duplicateSelectedObject = () => {
    
  if (!selectedObjectId) {
    return;
  }
  const selected = objects.find(object => object.id === selectedObjectId);
  if (!selected) {
    return;
  }
  const object = structuredClone(selected);
  object.id = crypto.randomUUID();
  object.x = (object.x ?? 0) + 15;
  object.y = (object.y ?? 0) + 15;
  addObject(object);
};

  /** Saves until the server has the newest edit, even one made mid-save. */
  const runSave = async () => {
    setSaving(true);

    try {
      while (savedEdits.current !== edits.current) {
        const sending = edits.current;
        const { _id, layout } = latestProject.current;
        await saveLayout(_id, layout.objects);
        savedEdits.current = sending;
      }

      setDirty(false);
    } finally {
      saveJob.current = null;
      setSaving(false);
    }
  };

  /** Callers during a save share it, so "save, then leave" waits for both. */
  const saveProject = useCallback(() => {
    if (!latestProject.current || savedEdits.current === edits.current) {
      return Promise.resolve();
    }

    saveJob.current ??= runSave();
    return saveJob.current;
  }, []);

  useLayoutEffect(() => {
    latestProject.current = project;
  }, [project]);

  useEffect(() => {
    if (!dirty || !project) return;
    clearTimeout(timer.current);
    // A failed save stays "Unsaved" and is tried again on the next edit.
    timer.current = setTimeout(() => saveProject().catch(() => {}), 2000);
    return () => clearTimeout(timer.current);
  }, [dirty, project, saveProject]);

  return (
    <EditorContext.Provider
      value={{
        project,
        setProject,
        objects,
        addObject,
        placeObjects,
        updateObject,
        selectedObjectId,
        setSelectedObjectId,
        selectObject,
        activeSide: currentSide,
        setActiveSide,
        twoSided,
        setSides,
        savePrintSettings,
        deleteSelectedObject,
        clearSelection,
        saveProject,
        copySelectedObject,
        pasteClipboard,
        duplicateSelectedObject,
        dirty,
        saving,
      }}
    >
      {children}
    </EditorContext.Provider>
  );
};

export const useEditor = () => useContext(EditorContext);