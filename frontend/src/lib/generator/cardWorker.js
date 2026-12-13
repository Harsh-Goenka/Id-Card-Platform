/**
 * Generation worker: renders cards on an OffscreenCanvas and returns JPEG
 * bytes (one per card side). Several of these run in parallel, one per
 * spare CPU core. Photos are read straight from IndexedDB, so they never
 * pass through the main thread.
 */
import { cellText, drawCard, photoKey } from "../render/cardRenderer";
import { getPhoto } from "../storage/localProjectStore";
import { fontsInLayout, loadFonts } from "../render/fonts";
import { setJpegDpi } from "./jpegDpi";

let state = null;

const loadPhotos = async (objects, record) => {
  const photos = new Map();

  await Promise.all(
    objects
      .filter((object) => object.type === "image" && object.binding)
      .map(async (object) => {
        const key = photoKey(cellText(record, object.binding));
        const blob = key ? await getPhoto(state.projectId, key) : null;

        if (!blob) {
          photos.set(object.id, null);
          return;
        }

        try {
          photos.set(object.id, await createImageBitmap(blob));
        } catch {
          photos.set(object.id, null);
        }
      })
  );

  return photos;
};

const render = async ({ index, record }) => {
  const { canvas, ctx, card, sides, quality, dpi } = state;
  const images = [];
  let missing = 0;
  let badCodes = 0;

  for (const side of sides) {
    const photos = await loadPhotos(side.objects, record);

    badCodes += drawCard(ctx, {
      width: card.width,
      height: card.height,
      background: side.background,
      objects: side.objects,
      record,
      getPhoto: (object) => photos.get(object.id) || null,
    });

    for (const bitmap of photos.values()) {
      if (bitmap) {
        bitmap.close();
      } else {
        missing += 1;
      }
    }

    const blob = await canvas.convertToBlob({ type: "image/jpeg", quality });
    images.push(setJpegDpi(new Uint8Array(await blob.arrayBuffer()), dpi));
  }

  self.postMessage(
    { type: "card", index, images, missing, badCodes },
    images.map((bytes) => bytes.buffer)
  );
};

self.onmessage = async ({ data }) => {
  try {
    if (data.type === "init") {
      await loadFonts(
        data.sides.flatMap((side) => fontsInLayout(side.objects)),
        self.fonts
      );

      const canvas = new OffscreenCanvas(data.card.width, data.card.height);

      state = {
        projectId: data.projectId,
        card: data.card,
        quality: data.quality,
        dpi: data.dpi,
        canvas,
        ctx: canvas.getContext("2d"),
        sides: await Promise.all(
          data.sides.map(async (side) => ({
            name: side.name,
            objects: side.objects,
            background: side.template ? await createImageBitmap(side.template) : null,
          }))
        ),
      };

      self.postMessage({ type: "ready" });
      return;
    }

    if (data.type === "render") {
      await render(data);
    }
  } catch (error) {
    self.postMessage({
      type: "error",
      index: data.index,
      message: error?.message || "Rendering failed",
    });
  }
};
