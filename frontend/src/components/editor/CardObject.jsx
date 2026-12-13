import { Group, Rect, Shape } from "react-konva";

import { useEditor } from "../../context/EditorContext";
import { useProjectAssets } from "../../context/ProjectAssetsContext";
import {
  drawImage,
  drawText,
  resolveText,
} from "../../lib/render/cardRenderer";

const MIN_SIZE = 12;

/**
 * One text or photo box on the editor canvas. Its contents are drawn by the
 * same renderer that generates the final cards, using the preview row.
 */
export default function CardObject({ object }) {
  const { selectedObjectId, setSelectedObjectId, updateObject } = useEditor();
  const { previewRecord, previewPhotos, fontsVersion } = useProjectAssets();
  const selected = selectedObjectId === object.id;
  const local = { ...object, x: 0, y: 0, rotation: 0 };

  const select = () => setSelectedObjectId(object.id);

  const drawContents = (context) => {
    const ctx = context._context;

    if (object.type === "text") {
      const text = resolveText(object, previewRecord);

      if (text) {
        drawText(ctx, local, text);
        return;
      }

      // Nothing to show yet: hint at what goes here.
      ctx.save();
      ctx.globalAlpha = 0.45;
      drawText(
        ctx,
        local,
        object.binding ? `{${object.binding}}` : "Add text in the panel"
      );
      ctx.restore();
      return;
    }

    const image = previewPhotos.get(object.id);

    if (image) {
      drawImage(ctx, local, image);
      return;
    }

    ctx.save();
    ctx.fillStyle = "rgba(89,99,87,.10)";
    ctx.fillRect(0, 0, object.width, object.height);
    ctx.fillStyle = "#596357";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const size = Math.max(12, Math.min(object.width, object.height) / 9);
    ctx.font = `bold ${size}px Inter, Arial, sans-serif`;
    ctx.fillText("PHOTO", object.width / 2, object.height / 2 - size * 0.7);
    ctx.font = `${size * 0.8}px Inter, Arial, sans-serif`;
    ctx.fillText(
      object.binding ? `from ${object.binding}` : "Link a column",
      object.width / 2,
      object.height / 2 + size * 0.7,
      object.width - 8
    );
    ctx.restore();
  };

  return (
    <Group
      id={object.id}
      x={object.x}
      y={object.y}
      rotation={object.rotation || 0}
      draggable
      onMouseDown={select}
      onTap={select}
      onDragStart={select}
      onDragEnd={(event) => {
        updateObject(object.id, {
          x: Math.round(event.target.x()),
          y: Math.round(event.target.y()),
        });
      }}
      onTransformEnd={(event) => {
        const node = event.target;
        const scaleX = node.scaleX();
        const scaleY = node.scaleY();

        node.scaleX(1);
        node.scaleY(1);

        updateObject(object.id, {
          x: Math.round(node.x()),
          y: Math.round(node.y()),
          width: Math.max(MIN_SIZE, Math.round(object.width * scaleX)),
          height: Math.max(MIN_SIZE, Math.round(object.height * scaleY)),
          rotation: Math.round(node.rotation() * 10) / 10,
        });
      }}
    >
      {/* Hit area and outline (not part of the generated card). */}
      <Rect
        width={object.width}
        height={object.height}
        fill="rgba(0,0,0,0.001)"
        stroke={selected ? "transparent" : "rgba(89,99,87,.55)"}
        strokeWidth={1}
        strokeScaleEnabled={false}
        dash={[6, 4]}
      />
      <Shape
        listening={false}
        width={object.width}
        height={object.height}
        sceneFunc={drawContents}
        // Redraw when fonts finish loading.
        fontsVersion={fontsVersion}
      />
    </Group>
  );
}
