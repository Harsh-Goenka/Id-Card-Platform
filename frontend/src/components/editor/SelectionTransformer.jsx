import { useEffect, useRef } from "react";

import { Transformer } from "react-konva";

import { useEditor } from "../../context/EditorContext";

export default function SelectionTransformer({

  stageRef,

}) {

  const transformerRef =
    useRef();

  const {

    selectedObjectId,
    objects,
  } = useEditor();

  useEffect(() => {

    const transformer =
      transformerRef.current;

    const stage =
      stageRef.current;

    if (
      !transformer ||
      !stage
    ) {

      return;

    }

    if (
      !selectedObjectId
    ) {

      transformer.nodes([]);

      transformer.getLayer()?.batchDraw();

      return;

    }

    const node =
      stage.findOne(

        `#${selectedObjectId}`

      );

    if (!node) {

      transformer.nodes([]);

      transformer.getLayer()?.batchDraw();

      return;

    }

    transformer.nodes([node]);

    transformer.getLayer()?.batchDraw();

      transformer.forceUpdate();
  }, [
    selectedObjectId,
    stageRef,
    objects,
  ]);

  return (

    <Transformer

      ref={transformerRef}

      rotateEnabled
      rotationSnaps={[0, 90, 180, 270]}
      rotationSnapTolerance={4}
      ignoreStroke

      keepRatio={false}

      anchorSize={10}
      anchorCornerRadius={3}

      borderStroke="#596357"
      anchorStroke="#596357"

      borderStrokeWidth={1}

    />

  );

}