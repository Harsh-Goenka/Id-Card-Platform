/**
 * Generation worker: renders cards on an OffscreenCanvas and returns JPEG
 * bytes. Several of these run in parallel, one per spare CPU core.
 * Photos are read straight from IndexedDB, so they never pass through the
 * main thread.
 */
import { cellText, drawCard, photoKey } from "../render/cardRenderer";
import { getPhoto } from "../storage/localProjectStore";
import { fontsInLayout, loadFonts } from "../render/fonts";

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
  const { canvas, ctx, card, objects, background, quality } = state;
  const photos = await loadPhotos(objects, record);

  drawCard(ctx, {
    width: card.width,
    height: card.height,
    background,
    objects,
    record,
    getPhoto: (object) => photos.get(object.id) || null,
  });

  let missing = 0;

  for (const bitmap of photos.values()) {
    if (bitmap) {
      bitmap.close();
    } else {
      missing += 1;
    }
  }

  const blob = await canvas.convertToBlob({ type: "image/jpeg", quality });
  const bytes = new Uint8Array(await blob.arrayBuffer());

  self.postMessage({ type: "card", index, bytes, missing }, [bytes.buffer]);
};

self.onmessage = async ({ data }) => {
  try {
    if (data.type === "init") {
      await loadFonts(fontsInLayout(data.objects), self.fonts);

      const canvas = new OffscreenCanvas(data.card.width, data.card.height);

      state = {
        projectId: data.projectId,
        card: data.card,
        objects: data.objects,
        quality: data.quality,
        canvas,
        ctx: canvas.getContext("2d"),
        background: data.template ? await createImageBitmap(data.template) : null,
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
