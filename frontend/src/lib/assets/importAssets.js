/**
 * Reads the files a user picks (spreadsheet, photos, templates) in the
 * browser and stores them on this device with localProjectStore.
 */
import { Unzip, UnzipInflate } from "fflate";
import { readSheet } from "read-excel-file/browser";

import { photoKey } from "../render/cardRenderer";
import {
  clearPhotos,
  getMeta,
  saveSpreadsheet,
  savePhotos,
  savePhotoSummary,
  saveTemplate,
} from "../storage/localProjectStore";

const IMAGE_TYPES = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
};

const extensionOf = (name) => name.split(".").pop().toLowerCase();

const baseName = (path) => path.split(/[\\/]/).pop();

const stripExtension = (name) => name.replace(/\.[^.]+$/, "");

/* ---------- Spreadsheet ---------- */

const formatCell = (value) => {
  if (value === null || value === undefined) {
    return "";
  }

  if (value instanceof Date) {
    return value.toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      timeZone: "UTC",
    });
  }

  return String(value).trim();
};

const stripBom = (text) => (text.charCodeAt(0) === 0xfeff ? text.slice(1) : text);

// Minimal CSV parser: quoted fields, escaped quotes, commas and newlines.
const parseCsv = (text) => {
  const rows = [];
  let row = [];
  let field = "";
  let quoted = false;

  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];

    if (quoted) {
      if (char === '"' && text[i + 1] === '"') {
        field += '"';
        i += 1;
      } else if (char === '"') {
        quoted = false;
      } else {
        field += char;
      }
    } else if (char === '"') {
      quoted = true;
    } else if (char === ",") {
      row.push(field);
      field = "";
    } else if (char === "\n" || char === "\r") {
      if (char === "\r" && text[i + 1] === "\n") {
        i += 1;
      }
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else {
      field += char;
    }
  }

  if (field || row.length) {
    row.push(field);
    rows.push(row);
  }

  return rows;
};

export const SPREADSHEET_ACCEPT = ".xlsx,.csv";

export const importSpreadsheet = async (projectId, file) => {
  const extension = extensionOf(file.name);

  if (extension === "xls") {
    throw new Error(
      "Old .xls files aren't supported. In Excel, use File > Save As > Excel Workbook (.xlsx)."
    );
  }

  if (!["xlsx", "csv"].includes(extension)) {
    throw new Error("Choose an Excel (.xlsx) or CSV file.");
  }

  let table;

  try {
    table =
      extension === "csv"
        ? parseCsv(stripBom(await file.text()))
        : await readSheet(file);
  } catch {
    throw new Error("This file couldn't be read. Check that it opens in Excel, then try again.");
  }

  const [headerRow = [], ...dataRows] = table;
  const headers = [];
  const used = new Set();

  headerRow.forEach((value, index) => {
    let header = formatCell(value) || `Column ${index + 1}`;

    while (used.has(header)) {
      header = `${header} (${index + 1})`;
    }

    used.add(header);
    headers.push(header);
  });

  if (headers.length === 0) {
    throw new Error("The first row should hold column names, such as Name and ID.");
  }

  const rows = dataRows
    .map((cells) => {
      const record = {};
      headers.forEach((header, index) => {
        record[header] = formatCell(cells[index]);
      });
      return record;
    })
    .filter((record) => Object.values(record).some(Boolean));

  if (rows.length === 0) {
    throw new Error("The spreadsheet has column names but no rows of data.");
  }

  await saveSpreadsheet(projectId, { name: file.name, headers, rows });

  return { name: file.name, headers, rowCount: rows.length };
};

/* ---------- Photos ---------- */

export const PHOTOS_ACCEPT = ".zip,.jpg,.jpeg,.png,.webp";

const BATCH_SIZE = 40;

const isPhotoPath = (path) => {
  const name = baseName(path);

  return (
    Boolean(IMAGE_TYPES[extensionOf(name)]) &&
    !name.startsWith(".") &&
    !path.includes("__MACOSX")
  );
};

const unzipPhotos = (file, onPhoto) =>
  new Promise((resolve, reject) => {
    const pending = [];
    let finishedReading = false;
    let entriesOpen = 0;
    let failed = false;

    const fail = (error) => {
      if (!failed) {
        failed = true;
        reject(error);
      }
    };

    const maybeDone = () => {
      if (finishedReading && entriesOpen === 0) {
        Promise.all(pending).then(resolve, fail);
      }
    };

    const unzip = new Unzip((entry) => {
      if (!isPhotoPath(entry.name)) {
        return;
      }

      const chunks = [];
      entriesOpen += 1;

      entry.ondata = (error, chunk, final) => {
        if (error) {
          fail(new Error("The ZIP file is damaged. Create it again and retry."));
          return;
        }

        chunks.push(chunk);

        if (final) {
          entriesOpen -= 1;
          const name = baseName(entry.name);
          pending.push(
            onPhoto(name, new Blob(chunks, { type: IMAGE_TYPES[extensionOf(name)] }))
          );
          maybeDone();
        }
      };

      entry.start();
    });

    unzip.register(UnzipInflate);

    const reader = file.stream().getReader();

    const pump = async () => {
      try {
        for (;;) {
          const { done, value } = await reader.read();

          if (done) {
            unzip.push(new Uint8Array(0), true);
            finishedReading = true;
            maybeDone();
            return;
          }

          unzip.push(value);
        }
      } catch {
        fail(new Error("The ZIP file couldn't be read. Create it again and retry."));
      }
    };

    pump();
  });

/**
 * Stores photos from a ZIP file or from image files picked directly.
 * Each photo is matched by its file name without the extension, so
 * "CE23007.jpg" belongs to the row whose linked column is "CE23007".
 */
export const importPhotos = async (projectId, files, onProgress = () => {}) => {
  const list = Array.from(files);
  const keys = new Set();
  const duplicates = [];
  let batch = [];
  let count = 0;

  await clearPhotos(projectId);

  const flush = async () => {
    const current = batch;
    batch = [];
    await savePhotos(projectId, current);
  };

  const addPhoto = async (name, blob) => {
    const key = photoKey(stripExtension(name));

    if (keys.has(key)) {
      duplicates.push(name);
      return;
    }

    keys.add(key);
    batch.push({ key, blob });
    count += 1;
    onProgress(count);

    if (batch.length >= BATCH_SIZE) {
      await flush();
    }
  };

  for (const file of list) {
    if (extensionOf(file.name) === "zip") {
      await unzipPhotos(file, addPhoto);
    } else if (IMAGE_TYPES[extensionOf(file.name)]) {
      await addPhoto(file.name, file);
    }
  }

  await flush();

  if (count === 0) {
    throw new Error("No JPG, PNG or WebP photos were found. Check the ZIP and try again.");
  }

  const name = list.length === 1 ? list[0].name : `${list.length} files`;

  await savePhotoSummary(projectId, { name, count, keys: [...keys] });

  return { name, count, duplicates };
};

/* ---------- Templates ---------- */

export const TEMPLATE_ACCEPT = ".jpg,.jpeg,.png,.webp";

const imageSize = async (file) => {
  const bitmap = await createImageBitmap(file);
  const size = { width: bitmap.width, height: bitmap.height };
  bitmap.close();
  return size;
};

/** Stores a card background. Returns a warning if its shape doesn't match the card. */
export const importTemplate = async (projectId, side, file, cardPixels) => {
  if (!IMAGE_TYPES[extensionOf(file.name)]) {
    throw new Error("Choose a JPG, PNG or WebP image for the template.");
  }

  let size;

  try {
    size = await imageSize(file);
  } catch {
    throw new Error("This image couldn't be opened. Try exporting it again as JPG or PNG.");
  }

  await saveTemplate(projectId, side, file);

  const imageRatio = size.width / size.height;
  const cardRatio = cardPixels.width / cardPixels.height;
  const mismatch = Math.abs(imageRatio - cardRatio) / cardRatio > 0.03;

  return {
    name: file.name,
    warning: mismatch
      ? `The image is ${size.width} × ${size.height} px, a different shape from the card, so it will be stretched. For a sharp print, use ${cardPixels.width} × ${cardPixels.height} px.`
      : size.width < cardPixels.width * 0.6
        ? `The image is ${size.width} × ${size.height} px and may print blurry. For a sharp print, use ${cardPixels.width} × ${cardPixels.height} px.`
        : null,
  };
};

/* ---------- Sample project ---------- */

const fetchBlob = async (url) => {
  const response = await fetch(url);

  if (!response.ok) {
    throw new Error(`Couldn't load ${url}`);
  }

  const blob = await response.blob();
  return new File([blob], baseName(url), { type: blob.type });
};

// Renamed whenever the sample design changes, so browsers load the new one.
export const SAMPLE_TEMPLATE = "template-front-v2.jpg";

/** Loads (or refreshes) the sample's card background. */
export const installSampleTemplate = async (projectId, cardPixels) => {
  const template = await fetchBlob(`/demo/${SAMPLE_TEMPLATE}`);
  await importTemplate(projectId, "front", template, cardPixels);
};

/** Loads the bundled sample files into this device's storage. */
export const installSampleAssets = async (projectId, cardPixels) => {
  const spreadsheet = await fetchBlob("/demo/students.xlsx");
  const { rowCount, headers } = await importSpreadsheet(projectId, spreadsheet);

  await installSampleTemplate(projectId, cardPixels);

  // Photo names match the Student ID column.
  const { rows } = (await getMeta(projectId)).excel;
  const photos = await Promise.all(
    rows.map((row) => fetchBlob(`/demo/photos/${row["Student ID"]}.jpg`))
  );
  await importPhotos(projectId, photos);

  return { rowCount, headers };
};
