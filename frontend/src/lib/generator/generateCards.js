/**
 * Generates every card in the browser and streams them into one ZIP:
 *   cards/0001-<id>.jpg ...        one print-resolution JPEG per row
 *   (or 0001-<id>-front.jpg and 0001-<id>-back.jpg for two-sided cards)
 *   print-sheets.pdf               print sheets with cut lines
 *
 * Rendering runs on a pool of Web Workers (one per spare CPU core). Results
 * are written in order as they finish, so memory stays flat: on desktop
 * Chrome and Edge the ZIP is written straight to disk.
 */
import { Zip, ZipPassThrough } from "fflate";

import { cellText, drawCard, photoKey } from "../render/cardRenderer";
import { getPhoto } from "../storage/localProjectStore";
import PdfWriter, { computePrintLayout, DEFAULT_PRINT } from "./pdfWriter";
import { fontsInLayout, loadFonts } from "../render/fonts";
import { setJpegDpi } from "./jpegDpi";

const JPEG_QUALITY = 0.92;
const CONSOLIDATE_BYTES = 32 * 1024 * 1024;

export class GenerationCancelled extends Error {
  constructor() {
    super("Generation cancelled");
    this.name = "GenerationCancelled";
  }
}

/* ---------- Output destinations ---------- */

class BlobSink {
  constructor() {
    this.parts = [];
    this.pending = [];
    this.pendingBytes = 0;
  }

  write(chunk) {
    this.pending.push(chunk);
    this.pendingBytes += chunk.length;

    // Turning chunks into Blobs lets the browser move them out of RAM.
    if (this.pendingBytes >= CONSOLIDATE_BYTES) {
      this.parts.push(new Blob(this.pending));
      this.pending = [];
      this.pendingBytes = 0;
    }
  }

  drain() {
    return Promise.resolve();
  }

  toBlob(type) {
    return new Blob([...this.parts, ...this.pending], { type });
  }
}

class FileSink {
  constructor(writable) {
    this.writable = writable;
    this.chain = Promise.resolve();
  }

  write(chunk) {
    this.chain = this.chain.then(() => this.writable.write(chunk));
  }

  drain() {
    return this.chain;
  }

  async close() {
    await this.chain;
    await this.writable.close();
  }

  async abort() {
    try {
      await this.writable.abort();
    } catch {
      // Already closed.
    }
  }
}

/**
 * Asks where to save the ZIP. Must be called straight from a click.
 * Returns null if the user closes the save dialog.
 */
export const chooseDestination = async (fileName) => {
  if (typeof window.showSaveFilePicker === "function") {
    try {
      const handle = await window.showSaveFilePicker({
        suggestedName: fileName,
        types: [{ description: "ZIP archive", accept: { "application/zip": [".zip"] } }],
      });
      return { kind: "file", handle, fileName };
    } catch (error) {
      if (error?.name === "AbortError") {
        return null;
      }
      // Blocked (e.g. inside an iframe): fall back to a normal download.
    }
  }

  return { kind: "download", fileName };
};

const downloadBlob = (blob, fileName) => {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
};

/* ---------- Renderers ---------- */

export const supportsWorkerRendering = () =>
  typeof Worker !== "undefined" &&
  typeof OffscreenCanvas !== "undefined" &&
  typeof OffscreenCanvas.prototype.convertToBlob === "function" &&
  typeof createImageBitmap === "function";

/** How many workers this device can run without slowing to a crawl. */
export const workerCount = () => {
  const cores = navigator.hardwareConcurrency || 4;
  const memory = navigator.deviceMemory || 8;
  const limit = memory <= 4 ? 2 : 8;
  return Math.max(1, Math.min(cores - 1, limit));
};

const createWorkerPool = async (count, init) => {
  const workers = [];

  const start = () =>
    new Promise((resolve, reject) => {
      const worker = new Worker(new URL("./cardWorker.js", import.meta.url), {
        type: "module",
      });
      const entry = { worker, busy: 0, tasks: new Map() };

      worker.onmessage = ({ data }) => {
        if (data.type === "ready") {
          resolve(entry);
          return;
        }

        const task = entry.tasks.get(data.index);

        if (!task) {
          if (data.type === "error") {
            reject(new Error(data.message));
          }
          return;
        }

        entry.tasks.delete(data.index);
        entry.busy -= 1;

        if (data.type === "card") {
          task.resolve({ images: data.images, missing: data.missing, badCodes: data.badCodes });
        } else {
          task.reject(new Error(data.message));
        }
      };

      worker.onerror = (event) => {
        event.preventDefault?.();
        const error = new Error(event.message || "A generation worker stopped");
        reject(error);
        entry.tasks.forEach((task) => task.reject(error));
        entry.tasks.clear();
      };

      worker.postMessage({ type: "init", ...init });
      workers.push(entry);
    });

  try {
    await Promise.all(Array.from({ length: count }, start));
  } catch (error) {
    workers.forEach(({ worker }) => worker.terminate());
    throw error;
  }

  return {
    capacity: count * 2,

    render(index, record) {
      const entry = workers.reduce((best, current) =>
        current.busy < best.busy ? current : best
      );

      entry.busy += 1;

      return new Promise((resolve, reject) => {
        entry.tasks.set(index, { resolve, reject });
        entry.worker.postMessage({ type: "render", index, record });
      });
    },

    destroy() {
      workers.forEach(({ worker }) => worker.terminate());
    },
  };
};

const decodeImage = async (blob) => {
  if (typeof createImageBitmap === "function") {
    return createImageBitmap(blob);
  }

  const url = URL.createObjectURL(blob);

  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    return image;
  } finally {
    URL.revokeObjectURL(url);
  }
};

/** Fallback for browsers without OffscreenCanvas in workers. */
const createMainThreadRenderer = async ({ projectId, card, sides, quality, dpi }) => {
  await loadFonts(sides.flatMap((side) => fontsInLayout(side.objects)), document.fonts);

  const canvas = document.createElement("canvas");
  canvas.width = card.width;
  canvas.height = card.height;
  const ctx = canvas.getContext("2d");
  const backgrounds = await Promise.all(
    sides.map((side) => (side.template ? decodeImage(side.template) : null))
  );

  return {
    capacity: 1,

    async render(index, record) {
      const images = [];
      let missing = 0;
      let badCodes = 0;

      for (const [sideIndex, side] of sides.entries()) {
        const photos = new Map();

        for (const object of side.objects) {
          if (object.type !== "image" || !object.binding) {
            continue;
          }

          const key = photoKey(cellText(record, object.binding));
          const blob = key ? await getPhoto(projectId, key) : null;
          const image = blob ? await decodeImage(blob).catch(() => null) : null;

          if (!image) {
            missing += 1;
          }

          photos.set(object.id, image);
        }

        badCodes += drawCard(ctx, {
          width: card.width,
          height: card.height,
          background: backgrounds[sideIndex],
          objects: side.objects,
          record,
          getPhoto: (object) => photos.get(object.id) || null,
        });

        photos.forEach((image) => image?.close?.());

        const blob = await new Promise((resolve) =>
          canvas.toBlob(resolve, "image/jpeg", quality)
        );
        images.push(setJpegDpi(new Uint8Array(await blob.arrayBuffer()), dpi));
      }

      // Let the page repaint between cards.
      await new Promise((resolve) => setTimeout(resolve, 0));

      return { images, missing, badCodes };
    },

    destroy() {},
  };
};

/* ---------- File names ---------- */

const safeName = (value) =>
  String(value)
    .normalize("NFKD")
    .replace(/[^\w.-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);

export const labelColumn = (objects) =>
  objects.find((object) => object.type === "image" && object.binding)?.binding ||
  objects.find((object) => object.type !== "image" && object.binding)?.binding ||
  null;

/* ---------- Main entry ---------- */

/**
 * project: { id, name }
 * card: { width, height } in pixels, plus widthMm, heightMm and dpi
 * sides: [{ name: "front", objects, template }, { name: "back", ... }]
 * print: print sheet settings (see DEFAULT_PRINT)
 * firstNumber: spreadsheet row number of rows[0], used in file names (1 = first row)
 * onProgress({ done, total, missingPhotos, badCodes })
 */
export const generateCards = async ({
  project,
  card,
  sides,
  rows,
  firstNumber = 1,
  print = DEFAULT_PRINT,
  destination,
  onProgress = () => {},
  signal,
}) => {
  const layout = computePrintLayout(card, print, sides.length);

  if (layout.error) {
    throw new Error(layout.error);
  }

  const total = rows.length;
  const sink =
    destination.kind === "file"
      ? new FileSink(await destination.handle.createWritable())
      : new BlobSink();

  let zipError = null;
  let resolveZip;
  const zipFinished = new Promise((resolve) => {
    resolveZip = resolve;
  });

  const zip = new Zip((error, chunk, final) => {
    if (error) {
      zipError = error;
      resolveZip();
      return;
    }

    sink.write(chunk);

    if (final) {
      resolveZip();
    }
  });

  const mtime = new Date();
  const addFile = (name, bytes) => {
    // JPEG and PDF data is already compressed: store it as-is.
    const entry = new ZipPassThrough(name);
    entry.mtime = mtime;
    zip.add(entry);
    entry.push(bytes, true);
  };

  const pdfSink = new BlobSink();
  const pdf = new PdfWriter(
    (chunk) => pdfSink.write(chunk),
    {
      widthMm: card.widthMm,
      heightMm: card.heightMm,
      pixelWidth: card.width,
      pixelHeight: card.height,
    },
    layout,
    { sides: sides.length, cutLines: print.cutLines !== false }
  );

  const init = {
    projectId: project.id,
    card: { width: card.width, height: card.height },
    sides,
    quality: JPEG_QUALITY,
    dpi: card.dpi,
  };

  let renderer;

  if (supportsWorkerRendering()) {
    try {
      renderer = await createWorkerPool(workerCount(), init);
    } catch (error) {
      console.warn("Worker rendering unavailable, using the main thread", error);
    }
  }

  if (!renderer) {
    renderer = await createMainThreadRenderer(init);
  }

  // Files keep their spreadsheet row number, so a range of rows 101-150
  // gives 0101-...jpg to 0150-...jpg.
  const digits = Math.max(4, String(firstNumber + total - 1).length);
  const column = labelColumn(sides.flatMap((side) => side.objects));
  const twoSided = sides.length > 1;
  const results = new Map();
  let nextToSend = 0;
  let nextToWrite = 0;

  let cardsMissingPhotos = 0;
  let cardsWithBadCodes = 0;

  const checkCancelled = () => {
    if (signal?.aborted) {
      throw new GenerationCancelled();
    }
  };

  try {
    await new Promise((resolve, reject) => {
      let inFlight = 0;
      let failed = false;

      const fail = (error) => {
        if (!failed) {
          failed = true;
          reject(error);
        }
      };

      signal?.addEventListener("abort", () => fail(new GenerationCancelled()), {
        once: true,
      });

      const writeReady = async () => {
        while (results.has(nextToWrite)) {
          const { images, missing, badCodes } = results.get(nextToWrite);
          results.delete(nextToWrite);

          const label = column ? safeName(cellText(rows[nextToWrite], column)) : "";
          const base = `cards/${String(firstNumber + nextToWrite).padStart(digits, "0")}${label ? `-${label}` : ""}`;

          images.forEach((bytes, side) => {
            addFile(twoSided ? `${base}-${sides[side].name}.jpg` : `${base}.jpg`, bytes);
          });
          pdf.addCard(images);

          cardsMissingPhotos += missing > 0 ? 1 : 0;
          cardsWithBadCodes += badCodes > 0 ? 1 : 0;
          nextToWrite += 1;
        }

        await sink.drain();
        onProgress({
          done: nextToWrite,
          total,
          missingPhotos: cardsMissingPhotos,
          badCodes: cardsWithBadCodes,
        });
      };

      const pump = () => {
        if (failed) {
          return;
        }

        if (nextToWrite === total) {
          resolve();
          return;
        }

        // Keep a bounded number of finished-but-unwritten cards in memory.
        while (
          inFlight < renderer.capacity &&
          nextToSend < total &&
          nextToSend - nextToWrite < renderer.capacity * 4
        ) {
          const index = nextToSend;
          nextToSend += 1;
          inFlight += 1;

          renderer
            .render(index, rows[index])
            .then(async (result) => {
              inFlight -= 1;
              results.set(index, result);
              await writeReady();
              pump();
            })
            .catch(fail);
        }
      };

      if (total === 0) {
        resolve();
      } else {
        pump();
      }
    });

    checkCancelled();
    renderer.destroy();

    pdf.finish();
    const pdfBlob = pdfSink.toBlob("application/pdf");

    const pdfEntry = new ZipPassThrough("print-sheets.pdf");
    pdfEntry.mtime = mtime;
    zip.add(pdfEntry);

    const reader = pdfBlob.stream().getReader();

    for (;;) {
      const { done, value } = await reader.read();
      checkCancelled();

      if (done) {
        pdfEntry.push(new Uint8Array(0), true);
        break;
      }

      pdfEntry.push(value);
      await sink.drain();
    }

    zip.end();
    await zipFinished;

    if (zipError) {
      throw zipError;
    }

    if (destination.kind === "file") {
      await sink.close();
    } else {
      downloadBlob(sink.toBlob("application/zip"), destination.fileName);
    }

    return {
      total,
      missingPhotos: cardsMissingPhotos,
      badCodes: cardsWithBadCodes,
      perPage: layout.perPage,
    };
  } catch (error) {
    renderer.destroy();
    zip.terminate();

    if (destination.kind === "file") {
      await sink.abort();
    }

    throw error;
  }
};
