import { useEffect, useRef, useState } from "react";

import { useEditor } from "../../context/EditorContext";
import StageCanvas from "./StageCanvas";
import { getCanvasPixelSize } from "../../utils/canvas";

const PADDING = 32;

/** Fits the card to the space available, on any screen size or zoom level. */
export default function CanvasArea() {
  const { project } = useEditor();
  const containerRef = useRef(null);
  const [space, setSpace] = useState({ width: 0, height: 0, ratio: 1 });

  useEffect(() => {
    const element = containerRef.current;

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
  }, []);

  const pixelSize = getCanvasPixelSize(project);
  const scale =
    space.width > 0
      ? Math.max(
          0.05,
          Math.min(
            (space.width - PADDING * 2) / pixelSize.width,
            (space.height - PADDING * 2) / pixelSize.height,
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
    dpi: project.card.dpi,
    unit: project.card.unit,
  };

  return (
    <main
      ref={containerRef}
      className="flex h-[70vh] min-h-[420px] flex-1 items-center justify-center overflow-hidden lg:h-auto lg:min-h-0"
      style={{ background: "#ECE8E2" }}
    >
      {scale > 0 && (
        <div style={{ boxShadow: "var(--shadow-lg)" }}>
          {/* Remount on pixel-ratio change so the canvas stays sharp. */}
          <StageCanvas key={space.ratio} canvas={canvas} />
        </div>
      )}
    </main>
  );
}
