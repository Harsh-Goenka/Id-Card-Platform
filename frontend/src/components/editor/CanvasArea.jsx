import { useEffect, useRef, useState } from "react";

import { useEditor } from "../../context/EditorContext";
import StageCanvas from "./StageCanvas";
import { getCanvasPixelSize } from "../../utils/canvas";

const PADDING = 24;
const GAP = 24;
const LABEL_HEIGHT = 32;

/** Measures the element and the screen's pixel ratio (browser zoom). */
function useSpace(ref) {
  const [space, setSpace] = useState({ width: 0, height: 0, ratio: 1 });

  useEffect(() => {
    const element = ref.current;

    if (!element) {
      return undefined;
    }

    const measure = () =>
      setSpace({
        width: element.clientWidth,
        height: element.clientHeight,
        ratio: window.devicePixelRatio || 1,
      });

    measure();

    const observer = new ResizeObserver(measure);
    observer.observe(element);

    // Browser zoom changes the pixel ratio without resizing the element.
    let media = window.matchMedia(`(resolution: ${window.devicePixelRatio}dppx)`);
    const onRatioChange = () => {
      measure();
      media.removeEventListener("change", onRatioChange);
      media = window.matchMedia(`(resolution: ${window.devicePixelRatio}dppx)`);
      media.addEventListener("change", onRatioChange);
    };
    media.addEventListener("change", onRatioChange);

    return () => {
      observer.disconnect();
      media.removeEventListener("change", onRatioChange);
    };
  }, [ref]);

  return space;
}

/** True on phone-sized screens. */
function useNarrow() {
  const query = "(max-width: 639px)";
  const [narrow, setNarrow] = useState(() => window.matchMedia(query).matches);

  useEffect(() => {
    const media = window.matchMedia(query);
    const onChange = () => setNarrow(media.matches);
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, []);

  return narrow;
}

/** Copy, paste and duplicate shortcuts for the selected box. */
function useClipboardShortcuts() {
  const { copySelectedObject, pasteClipboard, duplicateSelectedObject } = useEditor();

  useEffect(() => {
    const onKeyDown = (event) => {
      const target = event.target;

      if (
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target instanceof HTMLSelectElement ||
        target.isContentEditable ||
        !(event.ctrlKey || event.metaKey)
      ) {
        return;
      }

      const actions = { c: copySelectedObject, v: pasteClipboard, d: duplicateSelectedObject };
      const action = actions[event.key.toLowerCase()];

      if (action) {
        event.preventDefault();
        action();
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [copySelectedObject, pasteClipboard, duplicateSelectedObject]);
}

/**
 * Fits the card to the space available, on any screen size or zoom level.
 * Two-sided cards show front and back together: side by side for upright
 * cards, one above the other for wide ones.
 */
export default function CanvasArea() {
  const { project, twoSided, activeSide, setActiveSide, clearSelection } = useEditor();
  const containerRef = useRef(null);
  const space = useSpace(containerRef);
  const narrow = useNarrow();

  useClipboardShortcuts();

  const pixelSize = getCanvasPixelSize(project);
  // Phones show one side at a time, as large as possible, with a Front/Back switch.
  const single = twoSided && narrow;
  const showBoth = twoSided && !narrow;
  const sides = showBoth ? ["front", "back"] : [single ? activeSide : "front"];
  const wide = pixelSize.width > pixelSize.height;
  const stacked = showBoth && wide;
  const labels = twoSided ? LABEL_HEIGHT : 0;
  const padding = narrow ? 12 : PADDING;

  const availableWidth = space.width - padding * 2 - (showBoth && !stacked ? GAP : 0);
  const availableHeight =
    space.height - padding * 2 - labels * (stacked ? 2 : 1) - (stacked ? GAP : 0);

  const scale =
    space.width > 0
      ? Math.max(
          0.05,
          Math.min(
            availableWidth / (pixelSize.width * (showBoth && !stacked ? 2 : 1)),
            availableHeight / (pixelSize.height * (stacked ? 2 : 1)),
            1.5
          )
        )
      : 0;

  const canvas = {
    documentWidth: pixelSize.width,
    documentHeight: pixelSize.height,
    displayWidth: Math.round(pixelSize.width * scale),
    displayHeight: Math.round(pixelSize.height * scale),
    scale,
  };

  return (
    <main
      ref={containerRef}
      className="flex h-[40vh] min-h-[240px] flex-1 sm:h-[58vh] sm:min-h-[340px] items-center justify-center overflow-hidden lg:h-auto lg:min-h-0"
      style={{ background: "#ECE8E2" }}
      onMouseDown={(event) => {
        // Clicking the grey area around the card clears the selection.
        if (event.target === event.currentTarget) {
          clearSelection();
        }
      }}
    >
      {scale > 0 && (
        <div
          className="flex items-center justify-center"
          style={{ flexDirection: stacked ? "column" : "row", gap: showBoth ? GAP : 0 }}
        >
          {single && (
            <div className="flex flex-col items-center">
              <div className="mb-2 flex gap-1 rounded-full p-0.5" style={{ background: "rgba(255,255,255,.7)" }}>
                {["front", "back"].map((side) => (
                  <button
                    key={side}
                    type="button"
                    onClick={() => setActiveSide(side)}
                    aria-pressed={activeSide === side}
                    className="rounded-full px-4 py-1 text-xs font-semibold"
                    style={
                      activeSide === side
                        ? { background: "var(--primary)", color: "white" }
                        : { color: "var(--heading)" }
                    }
                  >
                    {side === "front" ? "Front" : "Back"}
                  </button>
                ))}
              </div>
              <div style={{ boxShadow: "var(--shadow-lg)" }}>
                <StageCanvas key={`${activeSide}-${space.ratio}`} side={activeSide} canvas={canvas} />
              </div>
            </div>
          )}
          {!single && sides.map((side) => {
            const active = twoSided && activeSide === side;

            return (
              <div key={side} className="flex flex-col items-center">
                {twoSided && (
                  <button
                    type="button"
                    onClick={() => setActiveSide(side)}
                    aria-pressed={active}
                    className="mb-2 rounded-full px-3 py-1 text-xs font-semibold transition-colors"
                    style={
                      active
                        ? { background: "var(--primary)", color: "white" }
                        : { background: "rgba(255,255,255,.7)", color: "var(--heading)" }
                    }
                    title={`New boxes are added to the ${side}`}
                  >
                    {side === "front" ? "Front" : "Back"}
                  </button>
                )}
                <div
                  style={{
                    boxShadow: active
                      ? "0 0 0 2px var(--primary), var(--shadow-lg)"
                      : "var(--shadow-lg)",
                  }}
                >
                  {/* Remount on pixel-ratio change so the canvas stays sharp. */}
                  <StageCanvas key={`${side}-${space.ratio}`} side={side} canvas={canvas} />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </main>
  );
}
