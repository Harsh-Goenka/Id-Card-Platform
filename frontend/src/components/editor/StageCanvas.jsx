import { useRef } from "react";
import { Stage, Layer, Rect, Image } from "react-konva";

import ObjectLayer from "./ObjectLayer";
import SelectionTransformer from "./SelectionTransformer";
import { useEditor } from "../../context/EditorContext";
import { useProjectAssets } from "../../context/ProjectAssetsContext";

/** One side of the card, with its background and boxes. */
export default function StageCanvas({ canvas, side = "front" }) {
  const stageRef = useRef(null);
  const { clearSelection, setActiveSide } = useEditor();
  const { backgrounds } = useProjectAssets();
  const background = backgrounds?.[side] || null;

  const onEmptyPress = (event) => {
    const target = event.target;

    if (target === target.getStage() || target.name() === "canvas-background") {
      clearSelection();
      setActiveSide(side);
    }
  };

  return (
    <Stage
      ref={stageRef}
      width={canvas.displayWidth}
      height={canvas.displayHeight}
      onMouseDown={onEmptyPress}
      onTouchStart={onEmptyPress}
    >
      <Layer scaleX={canvas.scale} scaleY={canvas.scale}>
        <Rect
          name="canvas-background"
          x={0}
          y={0}
          width={canvas.documentWidth}
          height={canvas.documentHeight}
          fill="white"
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
        <ObjectLayer side={side} />
        <SelectionTransformer stageRef={stageRef} />
      </Layer>
    </Stage>
  );
}
