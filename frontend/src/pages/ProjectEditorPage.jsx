import {
  useEffect,
  useState,
} from "react";

import {
  useParams,
} from "react-router-dom";

import {
  getProject,
} from "../services/project.service";

import {
  EditorProvider,
  useEditor,
} from "../context/EditorContext";

import EditorHeader from "../components/editor/EditorHeader";
import LeftSidebar from "../components/editor/LeftSidebar";
import CanvasArea from "../components/editor/CanvasArea";
import RightSidebar from "../components/editor/RightSidebar";
import BottomStatusBar from "../components/editor/BottomStatusBar";
import LeaveProjectDialog from "../components/editor/LeaveProjectDialog";
import GenerationDialog from "../components/editor/GenerationDialog";
import PrintSettingsDialog from "../components/editor/PrintSettingsDialog";
import { ProjectAssetsProvider } from "../context/ProjectAssetsContext";
import useCardGeneration, { cardSizeMm } from "../hooks/useCardGeneration";
import { labelColumn } from "../lib/generator/generateCards";
import { useProjectAssets } from "../context/ProjectAssetsContext";
import useLeaveProjectGuard from "../hooks/useLeaveProjectGuard";

function EditorContent() {
  const { projectId } = useParams();
  const {
    project,
    setProject,
    objects,
    selectedObjectId,
    updateObject,
    deleteSelectedObject,
    dirty,
  } = useEditor();

  const leaveGuard =
    useLeaveProjectGuard({
      enabled: Boolean(project),
    });

  const [loading, setLoading] = useState(true);
  
  // Progress tracking state for the global overlay freeze screen
  const [generationStatus, setGenerationStatus] = useState({
    isGenerating: false,
    completed: 0,
    total: 0
  });

  useEffect(() => {
    const fetchProject =
      async () => {
        try {
          const response =
            await getProject(
              projectId
            );
          setProject(
            response.data
          );
        } catch (error) {
          console.error(error);
        } finally {
          setLoading(false);
        }
      };
    fetchProject();
  }, [projectId, setProject]);

  useEffect(() => {
    const handleKeyDown =
      (event) => {
        // Disable keyboard manipulation loops if an export generation job is executing
        if (generationStatus.isGenerating) return;

        // Ignore editing shortcuts while the leave dialog is open
        if (leaveGuard.open) return;

        if (!selectedObjectId) {
          return;
        }

        if (
          event.key ===
          "Delete"
        ) {
          deleteSelectedObject();
          return;
        }

        const object =
          objects.find(
            (o) =>
              o.id ===
              selectedObjectId
          );

        if (!object)
          return;

        const step =
          event.shiftKey
            ? 10
            : 1;

        switch (
          event.key
        ) {
          case "ArrowLeft":
            updateObject(
              object.id,
              {
                x:
                  object.x -
                  step,
              }
            );
            break;
          case "ArrowRight":
            updateObject(
              object.id,
              {
                x:
                  object.x +
                  step,
              }
            );
            break;
          case "ArrowUp":
            updateObject(
              object.id,
              {
                y:
                  object.y -
                  step,
              }
            );
            break;
          case "ArrowDown":
            updateObject(
              object.id,
              {
                y:
                  object.y +
                  step,
              }
            );
            break;
          default:
            return;
        }
      };

    window.addEventListener(
      "keydown",
      handleKeyDown
    );

    return () =>
      window.removeEventListener(
        "keydown",
        handleKeyDown
      );
  }, [
    objects,
    selectedObjectId,
    updateObject,
    deleteSelectedObject,
    generationStatus.isGenerating,
    leaveGuard.open,
  ]);

  if (loading) {
    return (
      <div
        className="flex h-screen items-center justify-center"
        style={{
          background: "var(--background)",
          color: "var(--heading)",
        }}
      >
        <div className="text-lg font-medium">
          Loading Project...
        </div>
      </div>
    );
  }

  if (!project) {
    return (
      <div
        className="flex h-screen items-center justify-center"
        style={{
          background: "var(--background)",
          color: "var(--heading)",
        }}
      >
        <div className="text-lg font-medium">
          Unable to load project.
        </div>
      </div>
    );
  }

  return (
    <ProjectAssetsProvider>
      <EditorWorkspace
        onBusyChange={(busy) =>
          setGenerationStatus((previous) =>
            previous.isGenerating === busy ? previous : { ...previous, isGenerating: busy }
          )
        }
      />
      <LeaveProjectDialog
        open={leaveGuard.open}
        leaving={leaveGuard.leaving}
        dirty={dirty}
        generating={generationStatus.isGenerating}
        projectName={project.name}
        onStay={leaveGuard.cancelLeave}
        onLeave={leaveGuard.confirmLeave}
      />
    </ProjectAssetsProvider>
  );
}

function EditorWorkspace({ onBusyChange }) {
  const generation = useCardGeneration();
  const { project, twoSided, selectedObjectId, objects } = useEditor();
  const { rowCount, cardPixels, meta } = useProjectAssets();
  const [printOpen, setPrintOpen] = useState(false);
  // Phones show one panel at a time under the card; selecting a box opens its settings.
  const [mobileTab, setMobileTab] = useState("add");
  const [lastSelected, setLastSelected] = useState(selectedObjectId);

  if (selectedObjectId !== lastSelected) {
    setLastSelected(selectedObjectId);
    if (selectedObjectId) setMobileTab("edit");
  }

  useEffect(() => {
    onBusyChange(generation.active);
  }, [generation.active, onBusyChange]);

  return (
    <div
      className="flex min-h-screen flex-col lg:h-screen lg:overflow-hidden"
      style={{ background: "var(--background)" }}
      aria-hidden={generation.state.phase !== "idle" || undefined}
    >
      <EditorHeader
        onGenerate={() => {
          if (generation.canGenerate()) {
            setPrintOpen(true);
          }
        }}
        generating={generation.active}
      />
      <div className="flex flex-1 flex-col lg:flex-row lg:overflow-hidden">
        <div className="sticky top-0 z-20 flex flex-col lg:static lg:contents">
          <CanvasArea />
          <div
            role="tablist"
            aria-label="Editor panels"
            className="flex border-b lg:hidden"
            style={{ background: "var(--surface)", borderColor: "var(--border)" }}
          >
            {[
              ["add", "Add & files"],
              ["edit", selectedObjectId ? "Selected box" : "Card settings"],
            ].map(([id, label]) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={mobileTab === id}
                onClick={() => setMobileTab(id)}
                className="flex-1 py-3 text-sm font-semibold"
                style={{
                  color: mobileTab === id ? "var(--primary)" : "var(--muted)",
                  boxShadow: mobileTab === id ? "inset 0 -2px 0 var(--primary)" : "none",
                }}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        <div className={mobileTab === "add" ? "contents" : "hidden lg:contents"}>
          <LeftSidebar />
        </div>
        <div className={mobileTab === "edit" ? "contents" : "hidden lg:contents"}>
          <RightSidebar />
        </div>
      </div>
      <BottomStatusBar />
      {printOpen && (
        <PrintSettingsDialog
          open
          initial={project.print || undefined}
          card={cardSizeMm(project.card)}
          pixels={{ ...cardPixels, dpi: project.card.dpi }}
          rowCount={rowCount}
          rows={meta?.excel?.rows}
          labelColumn={labelColumn(objects)}
          twoSided={twoSided}
          onCancel={() => setPrintOpen(false)}
          onGenerate={(settings, range) => {
            setPrintOpen(false);
            generation.start(settings, range);
          }}
        />
      )}
      <GenerationDialog
        state={generation.state}
        onCancel={generation.cancel}
        onClose={generation.close}
      />
    </div>
  );
}

export default function ProjectEditorPage() {
  return (
    <EditorProvider>
      <EditorContent />
    </EditorProvider>
  );
}