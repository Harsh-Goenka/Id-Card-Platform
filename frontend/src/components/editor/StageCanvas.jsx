import { useEffect, useRef } from "react";
import { Stage, Layer, Rect, Image } from "react-konva";
import ObjectLayer from "./ObjectLayer";
import SelectionTransformer from "./SelectionTransformer";
import { useEditor } from "../../context/EditorContext";
import { useProjectAssets } from "../../context/ProjectAssetsContext";

export default function StageCanvas({ canvas }) {
  const stageRef = useRef(null);
 
  const {
    clearSelection,
    copySelectedObject,
    pasteClipboard,
    duplicateSelectedObject,
  } = useEditor();

  const { background } = useProjectAssets();

  useEffect(() => {
    const handleKeyDown = (event) => {
      const target = event.target;
      if (
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target.isContentEditable
      ) {
        return;
      }
      if (event.ctrlKey || event.metaKey) {
        const key = event.key.toLowerCase();
        switch (key) {
          case "c":
            event.preventDefault();
            copySelectedObject();
            break;
          case "v":
            event.preventDefault();
            pasteClipboard();
            break;
          case "d":
            event.preventDefault();
            duplicateSelectedObject();
            break;
        }
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [
    copySelectedObject,
    pasteClipboard,
    duplicateSelectedObject,
  ]);

  return (
    <Stage
      ref={stageRef}
      width={canvas.displayWidth}
      height={canvas.displayHeight}
      onMouseDown={(event) => {
        const target = event.target;
        if (
          target === target.getStage() ||
          target.name() === "canvas-background"
        ) {
          clearSelection();
        }
      }}
    >
      <Layer scaleX={canvas.scale} scaleY={canvas.scale}>
        <Rect
          name="canvas-background"
          x={0}
          y={0}
          width={canvas.documentWidth}
          height={canvas.documentHeight}
          fill="white"
          stroke="#D8D1C7"
          strokeWidth={1}
        />
        {background && (
          <Image
            name="canvas-background"
            image={background}
            x={0}
            y={0}
            width={canvas.documentWidth}
            height={canvas.documentHeight}
          />
        )}
        <ObjectLayer />
        <SelectionTransformer stageRef={stageRef} />
      </Layer>
    </Stage>
  );
}