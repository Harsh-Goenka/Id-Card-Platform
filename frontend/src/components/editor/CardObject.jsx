import { Group, Rect, Shape } from "react-konva";

import { useEditor } from "../../context/EditorContext";
import { useProjectAssets } from "../../context/ProjectAssetsContext";
import {
  barcodeValue,
  drawBarcode,
  drawImage,
  drawText,
  resolveText,
} from "../../lib/render/cardRenderer";

const MIN_SIZE = 12;

const placeholder = (ctx, object, title, subtitle, { tint = "rgba(89,99,87,.10)", ink = "#596357" } = {}) => {
  ctx.save();
  ctx.fillStyle = tint;
  ctx.fillRect(0, 0, object.width, object.height);
  ctx.fillStyle = ink;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const size = Math.max(12, Math.min(object.width / 7, object.height / 5, 40));
  ctx.font = `bold ${size}px Inter, Arial, sans-serif`;
  ctx.fillText(title, object.width / 2, object.height / 2 - size * 0.7, object.width - 8);
  ctx.font = `${size * 0.75}px Inter, Arial, sans-serif`;
  ctx.fillText(subtitle, object.width / 2, object.height / 2 + size * 0.7, object.width - 8);
  ctx.restore();
};

/**
 * One text, photo or barcode box on the editor canvas. Its contents are drawn by the
 * same renderer that generates the final cards, using the preview row.
 */
export default function CardObject({ object }) {
  const { selectedObjectId, selectObject, updateObject } = useEditor();
  const { previewRecord, previewPhotos, fontsVersion } = useProjectAssets();
  const selected = selectedObjectId === object.id;
  const local = { ...object, x: 0, y: 0, rotation: 0 };

  const select = () => selectObject(object.id);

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

    if (object.type === "barcode") {
      const value = barcodeValue(object, previewRecord);

      if (!value) {
        placeholder(
          ctx,
          local,
          object.format === "qrcode" ? "QR CODE" : "BARCODE",
          object.binding ? `from ${object.binding}` : "Link a column"
        );
        return;
      }

      const error = drawBarcode(ctx, local, value);

      if (error) {
        placeholder(ctx, local, "Can't encode", error, {
          tint: "rgba(162,59,44,.10)",
          ink: "#A23B2C",
        });
      }
      return;
    }

    const image = previewPhotos.get(object.id);

    drawImage(ctx, local, image || null, image ? null : (inner) =>
      placeholder(inner, local, "PHOTO", object.binding ? `from ${object.binding}` : "Link a column")
    );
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
