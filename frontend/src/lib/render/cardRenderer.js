/**
 * Draws ID cards with the Canvas 2D API.
 *
 * This is the only drawing code in the app: the editor preview, the
 * main-thread fallback and the generation workers all call it, so what the
 * user sees in the editor is exactly what gets exported.
 *
 * Every coordinate is in card pixels (card size in mm at the project DPI).
 * Works on a DOM canvas and on an OffscreenCanvas inside a worker.
 */

export { ALL_FONTS as FONT_FAMILIES } from "./fonts";

export const MIN_FONT_SIZE = 6;

// Text sits on a baseline 1 em below the top of its box (the rule saved
// designs were made with); wrapped lines
// are 1.2 em apart. Fixed ratios keep layout identical in every browser.
const BASELINE_RATIO = 1;
export const LINE_HEIGHT = 1.2;

const familyCss = (family) => {
  const name = family || "Arial";
  return /^[\w-]+$/.test(name) ? name : `"${name}"`;
};

export const fontString = (object, size) =>
  `${object.italic ? "italic " : ""}${object.bold ? "bold " : ""}${size}px ${familyCss(object.fontFamily)}, sans-serif`;

/** Value from the record for a column, as display text. */
export const cellText = (record, column) => {
  if (!record || !column) {
    return "";
  }

  const value = record[column];
  return value === null || value === undefined ? "" : String(value);
};

/**
 * Text a text box shows for one record: the linked column's value, or the
 * fixed text, in which {Column name} is replaced by that column's value.
 */
export const resolveText = (object, record) => {
  if (object.binding) {
    return cellText(record, object.binding);
  }

  const text = object.staticText || "";

  if (!record) {
    return text;
  }

  return text.replace(/\{([^{}]+)\}/g, (match, column) =>
    Object.prototype.hasOwnProperty.call(record, column)
      ? cellText(record, column)
      : match
  );
};

/** Normalised key used to match a spreadsheet value to a photo file name. */
export const photoKey = (value) =>
  String(value ?? "")
    .trim()
    .toLowerCase();

const breakLongWord = (ctx, word, maxWidth) => {
  const parts = [];
  let current = "";

  for (const char of Array.from(word)) {
    if (current && ctx.measureText(current + char).width > maxWidth) {
      parts.push(current);
      current = char;
    } else {
      current += char;
    }
  }

  if (current) {
    parts.push(current);
  }

  return parts;
};

/** Splits text into lines that fit maxWidth, breaking at spaces. */
export const wrapLines = (ctx, text, maxWidth) => {
  const lines = [];

  for (const paragraph of text.split("\n")) {
    const words = paragraph.split(/\s+/).filter(Boolean);
    let current = "";

    if (words.length === 0) {
      lines.push("");
      continue;
    }

    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;

      if (ctx.measureText(candidate).width <= maxWidth) {
        current = candidate;
        continue;
      }

      if (current) {
        lines.push(current);
      }

      if (ctx.measureText(word).width > maxWidth) {
        const pieces = breakLongWord(ctx, word, maxWidth);
        current = pieces.pop() || "";
        lines.push(...pieces);
      } else {
        current = word;
      }
    }

    lines.push(current);
  }

  return lines;
};

/** Largest font size (not above the chosen one) that fits the box width. */
const fitFontSize = (ctx, object, text) => {
  let low = MIN_FONT_SIZE;
  let high = Math.max(MIN_FONT_SIZE, Math.floor(object.fontSize));
  let best = low;

  const widest = (size) => {
    ctx.font = fontString(object, size);
    return Math.max(...text.split("\n").map((line) => ctx.measureText(line).width));
  };

  if (widest(high) <= object.width) {
    return object.fontSize;
  }

  while (low <= high) {
    const mid = Math.floor((low + high) / 2);

    if (widest(mid) <= object.width) {
      best = mid;
      low = mid + 1;
    } else {
      high = mid - 1;
    }
  }

  return best;
};

/** Font size and lines a text box will draw, given the text. */
export const layoutText = (ctx, object, text) => {
  const fontSize =
    object.textMode === "fit" ? fitFontSize(ctx, object, text) : object.fontSize;

  ctx.font = fontString(object, fontSize);

  const lines =
    object.textMode === "wrap"
      ? wrapLines(ctx, text, object.width)
      : text.split("\n");

  return { fontSize, lines };
};

const withObjectTransform = (ctx, object, draw) => {
  ctx.save();
  ctx.translate(object.x, object.y);

  if (object.rotation) {
    ctx.rotate((object.rotation * Math.PI) / 180);
  }

  ctx.beginPath();
  ctx.rect(0, 0, object.width, object.height);
  ctx.clip();

  draw();

  ctx.restore();
};

export const drawText = (ctx, object, text) => {
  if (!text) {
    return;
  }

  withObjectTransform(ctx, object, () => {
    const { fontSize, lines } = layoutText(ctx, object, text);
    const lineHeight = fontSize * LINE_HEIGHT;

    ctx.font = fontString(object, fontSize);
    ctx.fillStyle = object.color || "#000000";
    ctx.textBaseline = "alphabetic";
    ctx.textAlign = "left";

    lines.forEach((line, index) => {
      const baseline = fontSize * BASELINE_RATIO + index * lineHeight;

      if (baseline - fontSize > object.height) {
        return;
      }

      const width = ctx.measureText(line).width;
      const x =
        object.textAlign === "center"
          ? (object.width - width) / 2
          : object.textAlign === "right"
            ? object.width - width
            : 0;

      ctx.fillText(line, x, baseline);

      if (object.underline && line) {
        const thickness = Math.max(1, fontSize / 15);
        ctx.fillRect(x, baseline + fontSize * 0.1, width, thickness);
      }
    });
  });
};

/** Draws an image into a box using the object's fit mode. */
export const drawImage = (ctx, object, image) => {
  if (!image) {
    return;
  }

  const sourceWidth = image.width;
  const sourceHeight = image.height;

  if (!sourceWidth || !sourceHeight) {
    return;
  }

  withObjectTransform(ctx, object, () => {
    const { width, height } = object;

    if (object.fitMode === "stretch") {
      ctx.drawImage(image, 0, 0, width, height);
      return;
    }

    const scale =
      object.fitMode === "contain"
        ? Math.min(width / sourceWidth, height / sourceHeight)
        : Math.max(width / sourceWidth, height / sourceHeight);

    const drawWidth = sourceWidth * scale;
    const drawHeight = sourceHeight * scale;

    ctx.drawImage(
      image,
      (width - drawWidth) / 2,
      (height - drawHeight) / 2,
      drawWidth,
      drawHeight
    );
  });
};

/**
 * Draws one full card.
 * getPhoto(object) returns the decoded image for an image box, or null.
 */
export const drawCard = (ctx, { width, height, background, objects, record, getPhoto }) => {
  ctx.save();
  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, width, height);

  if (background) {
    ctx.drawImage(background, 0, 0, width, height);
  }

  for (const object of objects) {
    if (object.type === "image") {
      drawImage(ctx, object, getPhoto(object));
    } else if (object.type === "text") {
      drawText(ctx, object, resolveText(object, record));
    }
  }

  ctx.restore();
};
