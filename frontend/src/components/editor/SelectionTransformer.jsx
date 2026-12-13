import { useEffect, useRef } from "react";
import { Transformer } from "react-konva";

import { useEditor } from "../../context/EditorContext";

// Bigger handles on touch screens, so they can be grabbed with a finger.
const coarsePointer =
  typeof window !== "undefined" && window.matchMedia?.("(pointer: coarse)").matches;

export default function SelectionTransformer({ stageRef }) {
  const transformerRef = useRef();
  const { selectedObjectId, objects } = useEditor();

  useEffect(() => {
    const transformer = transformerRef.current;
    const stage = stageRef.current;

    if (!transformer || !stage) {
      return;
    }

    // Each side has its own stage: only the one holding the box shows handles.
    const node = selectedObjectId ? stage.findOne(`#${selectedObjectId}`) : null;

    transformer.nodes(node ? [node] : []);
    transformer.forceUpdate();
    transformer.getLayer()?.batchDraw();
  }, [selectedObjectId, stageRef, objects]);

  return (
    <Transformer
      ref={transformerRef}
      rotateEnabled
      rotationSnaps={[0, 90, 180, 270]}
      rotationSnapTolerance={4}
      ignoreStroke
      keepRatio={false}
      anchorSize={coarsePointer ? 18 : 10}
      rotateAnchorOffset={coarsePointer ? 34 : 24}
      anchorCornerRadius={3}
      borderStroke="#596357"
      anchorStroke="#596357"
      borderStrokeWidth={1}
    />
  );
}
