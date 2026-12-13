import { ChevronLeft, ChevronRight } from "lucide-react";

import { useEditor } from "../../context/EditorContext";
import { useProjectAssets } from "../../context/ProjectAssetsContext";

/** Shows which spreadsheet row the canvas is previewing, with arrows to step through rows. */
export default function BottomStatusBar() {
  const { objects } = useEditor();
  const { rowCount, previewIndex, setPreviewIndex } = useProjectAssets();

  const step = (delta) =>
    setPreviewIndex(Math.min(rowCount - 1, Math.max(0, previewIndex + delta)));

  return (
    <footer
      className="sticky bottom-0 z-20 flex h-11 shrink-0 items-center justify-between gap-4 border-t px-4 text-xs sm:px-6"
      style={{ background: "var(--surface)", borderColor: "var(--border)", color: "var(--muted)" }}
    >
      <span>
        {objects.length} {objects.length === 1 ? "box" : "boxes"}
      </span>

      {rowCount > 0 ? (
        <div className="flex items-center gap-2" style={{ color: "var(--heading)" }}>
          <span className="hidden sm:inline" style={{ color: "var(--muted)" }}>
            Previewing
          </span>
          <button
            type="button"
            onClick={() => step(-1)}
            disabled={previewIndex === 0}
            aria-label="Previous row"
            className="flex h-8 w-8 items-center justify-center rounded-lg hover:bg-black/5 disabled:opacity-30"
          >
            <ChevronLeft size={16} />
          </button>
          <span className="tabular-nums font-medium">
            Row {(previewIndex + 1).toLocaleString()} of {rowCount.toLocaleString()}
          </span>
          <button
            type="button"
            onClick={() => step(1)}
            disabled={previewIndex >= rowCount - 1}
            aria-label="Next row"
            className="flex h-8 w-8 items-center justify-center rounded-lg hover:bg-black/5 disabled:opacity-30"
          >
            <ChevronRight size={16} />
          </button>
        </div>
      ) : (
        <span>Add a spreadsheet to preview real data</span>
      )}
    </footer>
  );
}
