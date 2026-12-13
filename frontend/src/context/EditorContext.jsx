/* eslint-disable react-refresh/only-export-components */
import {
  createContext,
  useContext,
  useEffect,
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
  const objects = project?.layout?.objects ?? [];
  const twoSided = project?.card?.sides === "double";
  // New boxes go on the side being edited.
  const currentSide = twoSided ? activeSide : "front";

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
    setDirty(true);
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
    setDirty(true);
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
    setDirty(true);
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
    setDirty(true);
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

  const saveProject = async () => {
    if (!project || saving || !dirty) return;
    try {
      setSaving(true);
      await saveLayout(project._id, project.layout.objects);
      setDirty(false);
    } finally {
      setSaving(false);
    }
  };

  useEffect(() => {
    if (!dirty || !project) return;
    clearTimeout(timer.current);
    timer.current = setTimeout(saveProject, 2000);
    return () => clearTimeout(timer.current);
  }, [dirty, project]);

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