import { useEditor } from "../../context/EditorContext";
import { useProjectAssets } from "../../context/ProjectAssetsContext";
import { useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  Save,
  Sparkles,
  CheckCircle2,
  Circle,
} from "lucide-react";

export default function EditorHeader({ onGenerate, generating }) {
  const {
    project,
    saveProject,
    dirty,
    saving,
  } = useEditor();
  const { rowCount } = useProjectAssets();

  const navigate = useNavigate();

  return (
    <header
      className="border-b px-4 py-3 sm:px-8"
      style={{
        background: "var(--surface)",
        borderColor: "var(--border)",
      }}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        {/* LEFT */}
        <div className="flex min-w-0 items-center gap-4">
          <button
            type="button"
            onClick={() => navigate("/dashboard")}
            aria-label="Exit project"
            title="Exit to dashboard"
            className="secondary-btn group flex h-11 shrink-0 items-center gap-2 rounded-2xl px-4 text-sm font-medium"
            style={{
              color: "var(--heading)",
            }}
          >
            <ArrowLeft
              size={18}
              className="transition-transform duration-200 group-hover:-translate-x-0.5"
            />
            <span className="hidden sm:inline">Exit</span>
          </button>
        <div className="min-w-0">
          <div className="flex min-w-0 items-center gap-3">
            <h1 
              className="truncate text-xl font-black tracking-tight sm:text-3xl bg-gradient-to-r from-[var(--heading)] to-[var(--primary)] bg-clip-text text-transparent"
            >
              {project.name}
            </h1>
            <span
              className="hidden shrink-0 rounded-full px-3 py-1 text-xs font-medium sm:inline"
              style={{
                background: "rgba(198,185,167,.15)",
                color: "var(--primary)",
              }}
            >
              {project.isSample ? "Sample project" : "Editor"}
            </span>
          </div>
          {project.isSample && (
            <p
              className="mt-1 hidden items-center gap-1.5 text-sm md:flex"
              style={{
                color: "var(--muted)",
              }}
            >
              <Sparkles size={14} color="var(--primary)" />
              Data, photos and design are already connected. Press{" "}
              <span className="font-semibold" style={{ color: "var(--heading)" }}>
                Generate
              </span>{" "}
              to make {rowCount || 24} print-ready cards, or change the design first.
            </p>
          )}
        </div>
        </div>

        {/* RIGHT */}
        <div className="flex items-center gap-2 sm:gap-4">
          {/* Save Status */}
          <div
            className="flex items-center gap-2 rounded-full px-4 py-2"
            style={{
              background: "rgba(198,185,167,.10)",
            }}
          >
            {saving ? (
              <Circle size={12} color="#C08B2C" fill="#C08B2C" />
            ) : dirty ? (
              <Circle size={12} color="#C08B2C" fill="#C08B2C" />
            ) : (
              <CheckCircle2 size={16} color="#4F7A63" />
            )}
            <span
              className="text-sm"
              style={{
                color: "var(--heading)",
              }}
            >
              {saving ? "Saving..." : dirty ? "Unsaved" : "Saved"}
            </span>
          </div>

          {/* Save */}
          <button
            onClick={saveProject}
            disabled={saving || !dirty || generating}
            className="hidden items-center gap-2 rounded-2xl px-5 py-3 transition sm:flex disabled:cursor-not-allowed disabled:opacity-40"
            style={{
              border: "1px solid var(--border)",
              background: "white",
              color: "var(--heading)",
            }}
          >
            <Save size={18} />
            Save
          </button>

          {/* Generate */}
          <button
            onClick={onGenerate}
            disabled={generating}
            title={rowCount ? `Make ${rowCount} cards` : "Add a spreadsheet first"}
            className="flex items-center gap-2 rounded-2xl px-6 py-3 text-white transition disabled:opacity-50 disabled:cursor-not-allowed"
            style={{
              background: "var(--primary)",
              boxShadow: "var(--shadow-md)",
            }}
          >
            <Sparkles size={18} />
            Generate{rowCount ? ` ${rowCount.toLocaleString()}` : ""}
          </button>
        </div>
      </div>
    </header>
  );
}