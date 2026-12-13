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

import { code128, code39, datamatrix, ean13, pdf417, qrcode, upca } from "bwip-js/browser";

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
    Object.prototype.hasOwnProperty.call(record, column) ? cellText(record, column) : match,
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
  const fontSize = object.textMode === "fit" ? fitFontSize(ctx, object, text) : object.fontSize;

  ctx.font = fontString(object, fontSize);

  const lines = object.textMode === "wrap" ? wrapLines(ctx, text, object.width) : text.split("\n");

  return { fontSize, lines };
};

/* ---------- Shared helpers ---------- */

/** "#RRGGBB" (or #RGB) plus an opacity, as an rgba() colour. */
export const withAlpha = (hex, alpha) => {
  let value = String(hex || "#000000").replace("#", "");

  if (value.length === 3) {
    value = value
      .split("")
      .map((char) => char + char)
      .join("");
  }

  const number = parseInt(value.slice(0, 6), 16) || 0;
  return `rgba(${(number >> 16) & 255}, ${(number >> 8) & 255}, ${number & 255}, ${alpha})`;
};

/**
 * Canvas shadows are measured in screen pixels, not in the drawing's units.
 * This is how many screen pixels one card pixel is, so effects look the same
 * in the editor (zoomed) as in the generated card.
 */
const deviceScale = (ctx) => {
  const matrix = ctx.getTransform?.();
  return matrix ? Math.hypot(matrix.a, matrix.b) || 1 : 1;
};

/**
 * `corners` says which corners are rounded: [top-left, top-right,
 * bottom-right, bottom-left]. All four when it is missing.
 */
const roundedRect = (ctx, x, y, width, height, radius, corners) => {
  const r = Math.max(0, Math.min(radius, width / 2, height / 2));

  ctx.beginPath();

  if (r === 0) {
    ctx.rect(x, y, width, height);
    return;
  }

  const [tl, tr, br, bl] = [0, 1, 2, 3].map((index) =>
    !Array.isArray(corners) || corners[index] !== false ? r : 0,
  );

  // arcTo with a radius of 0 draws a square corner.
  ctx.moveTo(x + tl, y);
  ctx.arcTo(x + width, y, x + width, y + height, tr);
  ctx.arcTo(x + width, y + height, x, y + height, br);
  ctx.arcTo(x, y + height, x, y, bl);
  ctx.arcTo(x, y, x + width, y, tl);
  ctx.closePath();
};

/**
 * Moves to the box's corner and rotates. Drawing is clipped to the box,
 * grown by `pad` on every side and `extraBottom` below (for text effects).
 */
const withObjectTransform = (ctx, object, draw, { pad = 0, extraBottom = 0 } = {}) => {
  ctx.save();
  ctx.translate(object.x, object.y);

  if (object.rotation) {
    ctx.rotate((object.rotation * Math.PI) / 180);
  }

  ctx.beginPath();
  ctx.rect(-pad, -pad, object.width + pad * 2, object.height + pad * 2 + extraBottom);
  ctx.clip();

  draw();

  ctx.restore();
};

/* ---------- Text ---------- */

/** A scratch canvas, on the page or in a worker. */
const createLayer = (width, height) => {
  if (width < 1 || height < 1 || width * height > 40_000_000) return null;
  if (typeof OffscreenCanvas !== "undefined") return new OffscreenCanvas(width, height);
  if (typeof document !== "undefined") {
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    return canvas;
  }
  return null;
};

/** How far outside the box an effect can reach, in card pixels. */
const effectPad = (object) =>
  Math.max(
    object.strokeWidth > 0 ? object.strokeWidth : 0,
    object.glow ? (object.glowSize || 0) * 1.5 : 0,
    object.shadow
      ? (object.shadowBlur || 0) * 1.5 +
          Math.max(Math.abs(object.shadowOffsetX || 0), Math.abs(object.shadowOffsetY || 0))
      : 0,
  );

export const drawText = (ctx, object, text) => {
  if (!text) {
    return;
  }

  const { fontSize, lines } = layoutText(ctx, object, text);
  const lineHeight = fontSize * LINE_HEIGHT;

  const placed = [];

  lines.forEach((line, index) => {
    const baseline = fontSize * BASELINE_RATIO + index * lineHeight;

    if (baseline - fontSize <= object.height) {
      placed.push({ line, baseline });
    }
  });

  if (placed.length === 0) {
    return;
  }

  // Bottom of the text block: last baseline plus the descenders.
  const mirrorY = placed[placed.length - 1].baseline + fontSize * 0.25;
  const gap = object.reflectionGap || 0;
  const reflectionExtra = object.reflection ? Math.max(0, mirrorY + gap - object.height) + mirrorY : 0;

  withObjectTransform(
    ctx,
    object,
    () => {
      const scale = deviceScale(ctx);

      ctx.font = fontString(object, fontSize);
      ctx.textBaseline = "alphabetic";
      ctx.textAlign = "left";
      ctx.lineJoin = "round";
      ctx.miterLimit = 2;

      const positions = placed.map(({ line, baseline }) => {
        const width = ctx.measureText(line).width;
        const x =
          object.textAlign === "center"
            ? (object.width - width) / 2
            : object.textAlign === "right"
              ? object.width - width
              : 0;

        return { line, baseline, x, width };
      });

      const strokeWidth = object.strokeWidth > 0 ? object.strokeWidth : 0;
      const color = object.color || "#000000";

      const paint = (target, fill, { stroke = true } = {}) => {
        target.font = ctx.font;
        target.textBaseline = "alphabetic";
        target.textAlign = "left";
        target.lineJoin = "round";
        target.miterLimit = 2;

        positions.forEach(({ line, baseline, x, width }) => {
          if (stroke && strokeWidth) {
            // Twice as wide, then the fill covers the inner half: an outside outline.
            target.lineWidth = strokeWidth * 2;
            target.strokeStyle = object.strokeColor || "#FFFFFF";
            target.strokeText(line, x, baseline);
          }

          target.fillStyle = fill;
          target.fillText(line, x, baseline);

          if (object.underline && line) {
            target.fillRect(x, baseline + fontSize * 0.1, width, Math.max(1, fontSize / 15));
          }
        });
      };

      /** Glow, shadow, outline and text: everything the reflection mirrors too. */
      const paintAll = (target, pixelScale) => {
        // Glow: a soft halo in the glow colour, drawn twice for strength.
        if (object.glow && object.glowSize > 0) {
          target.save();
          target.shadowColor = object.glowColor || "#FFFFFF";
          target.shadowBlur = object.glowSize * pixelScale;
          target.shadowOffsetX = 0;
          target.shadowOffsetY = 0;
          paint(target, object.glowColor || "#FFFFFF");
          paint(target, object.glowColor || "#FFFFFF");
          target.restore();
        }

        // Drop shadow.
        if (object.shadow) {
          target.save();
          target.shadowColor = withAlpha(object.shadowColor || "#000000", object.shadowOpacity ?? 0.5);
          target.shadowBlur = (object.shadowBlur || 0) * pixelScale;
          target.shadowOffsetX = (object.shadowOffsetX || 0) * pixelScale;
          target.shadowOffsetY = (object.shadowOffsetY || 0) * pixelScale;
          paint(target, color);
          target.restore();
        }

        paint(target, color);
      };

      // Reflection: a faded, upside-down copy of the finished text, effects included.
      if (object.reflection) {
        const pad = effectPad(object);
        const layer = createLayer(
          Math.ceil((object.width + pad * 2) * scale),
          Math.ceil((mirrorY + pad * 2) * scale),
        );

        if (layer) {
          const lctx = layer.getContext("2d");
          lctx.scale(scale, scale);
          lctx.translate(pad, pad);
          paintAll(lctx, scale);

          // Fade out towards the top of the text, which ends up furthest away.
          const top = positions[0].baseline - fontSize;
          const fade = lctx.createLinearGradient(0, mirrorY, 0, top + (mirrorY - top) * 0.15);
          fade.addColorStop(0, `rgba(0,0,0,${object.reflectionOpacity ?? 0.35})`);
          fade.addColorStop(1, "rgba(0,0,0,0)");
          lctx.globalCompositeOperation = "destination-in";
          lctx.fillStyle = fade;
          lctx.fillRect(-pad, -pad, object.width + pad * 2, mirrorY + pad * 2);

          ctx.save();
          ctx.translate(0, mirrorY * 2 + gap);
          ctx.scale(1, -1);
          ctx.drawImage(layer, -pad, -pad, object.width + pad * 2, mirrorY + pad * 2);
          ctx.restore();
        }
      }

      paintAll(ctx, scale);
    },
    { pad: effectPad(object), extraBottom: reflectionExtra },
  );
};

/* ---------- Photos ---------- */

const drawFitted = (ctx, object, image) => {
  const { width, height } = object;
  const sourceWidth = image.width;
  const sourceHeight = image.height;

  if (!sourceWidth || !sourceHeight) {
    return;
  }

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

  ctx.drawImage(image, (width - drawWidth) / 2, (height - drawHeight) / 2, drawWidth, drawHeight);
};

/** Photo shapes offered in the editor. */
export const PHOTO_SHAPES = [
  { value: "rect", label: "Rectangle" },
  { value: "ellipse", label: "Oval / circle" },
  { value: "hexagon", label: "Hexagon" },
  { value: "pentagon", label: "Pentagon" },
  { value: "octagon", label: "Octagon" },
  { value: "diamond", label: "Diamond" },
  { value: "triangle", label: "Triangle" },
  { value: "star", label: "Star" },
  { value: "shield", label: "Shield" },
];

/** Points of a regular polygon stretched to fill the box, first point at the top. */
const polygonPoints = (width, height, sides, rotation = 0) =>
  Array.from({ length: sides }, (_, index) => {
    const angle = rotation - Math.PI / 2 + (index * 2 * Math.PI) / sides;
    return [width / 2 + (Math.cos(angle) * width) / 2, height / 2 + (Math.sin(angle) * height) / 2];
  });

/** Traces a closed polygon, rounding each corner by up to `radius`. */
const tracePoints = (ctx, points, radius = 0) => {
  ctx.beginPath();

  if (!(radius > 0)) {
    points.forEach(([x, y], index) => (index ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
    return;
  }

  const count = points.length;
  const at = (index) => points[(index + count) % count];
  // Start halfway along the last side so every corner is drawn with arcTo.
  const [lx, ly] = at(-1);
  const [fx, fy] = at(0);
  ctx.moveTo((lx + fx) / 2, (ly + fy) / 2);

  for (let index = 0; index < count; index += 1) {
    const [px, py] = at(index - 1);
    const [cx, cy] = at(index);
    const [nx, ny] = at(index + 1);
    // Never round more than the shorter neighbouring half-side allows.
    const limit = Math.min(Math.hypot(cx - px, cy - py), Math.hypot(nx - cx, ny - cy)) / 2;
    const angle = Math.acos(
      Math.max(
        -1,
        Math.min(
          1,
          ((px - cx) * (nx - cx) + (py - cy) * (ny - cy)) /
            (Math.hypot(px - cx, py - cy) * Math.hypot(nx - cx, ny - cy) || 1),
        ),
      ),
    );
    const fit = limit * Math.tan(angle / 2);
    ctx.arcTo(cx, cy, nx, ny, Math.max(0, Math.min(radius, fit)));
  }

  ctx.closePath();
};

/** Traces the photo box's outline (its shape) as the current path. */
export const tracePhotoShape = (ctx, object) => {
  const { width: w, height: h } = object;
  const radius = object.cornerRadius || 0;

  switch (object.shape) {
    case "ellipse":
      ctx.beginPath();
      ctx.ellipse(w / 2, h / 2, w / 2, h / 2, 0, 0, Math.PI * 2);
      return;
    case "hexagon":
      // Flat sides left and right, points top and bottom: suits portraits.
      return tracePoints(
        ctx,
        [
          [w / 2, 0],
          [w, h * 0.25],
          [w, h * 0.75],
          [w / 2, h],
          [0, h * 0.75],
          [0, h * 0.25],
        ],
        radius,
      );
    case "pentagon": {
      // Stretch so the pentagon touches all four sides of the box.
      const points = polygonPoints(1, 1, 5);
      const minY = Math.min(...points.map(([, y]) => y));
      const maxY = Math.max(...points.map(([, y]) => y));
      const minX = Math.min(...points.map(([x]) => x));
      const maxX = Math.max(...points.map(([x]) => x));
      return tracePoints(
        ctx,
        points.map(([x, y]) => [((x - minX) / (maxX - minX)) * w, ((y - minY) / (maxY - minY)) * h]),
        radius,
      );
    }
    case "octagon": {
      const cut = 0.29;
      return tracePoints(
        ctx,
        [
          [w * cut, 0],
          [w * (1 - cut), 0],
          [w, h * cut],
          [w, h * (1 - cut)],
          [w * (1 - cut), h],
          [w * cut, h],
          [0, h * (1 - cut)],
          [0, h * cut],
        ],
        radius,
      );
    }
    case "diamond":
      return tracePoints(
        ctx,
        [
          [w / 2, 0],
          [w, h / 2],
          [w / 2, h],
          [0, h / 2],
        ],
        radius,
      );
    case "triangle":
      return tracePoints(
        ctx,
        [
          [w / 2, 0],
          [w, h],
          [0, h],
        ],
        radius,
      );
    case "star": {
      const points = [];
      for (let index = 0; index < 10; index += 1) {
        const angle = -Math.PI / 2 + (index * Math.PI) / 5;
        const reach = index % 2 === 0 ? 0.5 : 0.21;
        points.push([0.5 + Math.cos(angle) * reach, 0.5 + Math.sin(angle) * reach]);
      }
      const minY = Math.min(...points.map(([, y]) => y));
      const maxY = Math.max(...points.map(([, y]) => y));
      return tracePoints(
        ctx,
        points.map(([x, y]) => [x * w, ((y - minY) / (maxY - minY)) * h]),
        radius,
      );
    }
    case "shield":
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(w, 0);
      ctx.lineTo(w, h * 0.55);
      ctx.quadraticCurveTo(w, h * 0.85, w / 2, h);
      ctx.quadraticCurveTo(0, h * 0.85, 0, h * 0.55);
      ctx.closePath();
      return;
    default:
      roundedRect(ctx, 0, 0, w, h, object.cornerRadius || 0, object.roundCorners);
  }
};

/** The photo's borders, outermost first: the main one, then up to two inside it. */
export const photoBorders = (object) =>
  [
    { width: object.borderWidth, color: object.borderColor || "#FFFFFF" },
    ...(Array.isArray(object.extraBorders) ? object.extraBorders : []),
  ].filter((border) => border && border.width > 0);

/**
 * Draws a photo box: the photo clipped to its shape, then the borders inside
 * the edge, one within another. `fill(ctx)` draws the contents when there is
 * no photo (the editor uses it for a placeholder).
 */
export const drawImage = (ctx, object, image, fill) => {
  const borders = photoBorders(object);

  if (!image && !fill && borders.length === 0) {
    return;
  }

  withObjectTransform(ctx, object, () => {
    ctx.save();
    tracePhotoShape(ctx, object);
    ctx.clip();

    if (image) {
      drawFitted(ctx, object, image);
    } else if (fill) {
      fill(ctx);
    }

    // Borders sit inside the shape: a stroke twice as wide, clipped to the
    // shape, shows only its inner half. Paint the deepest ring first so each
    // outer ring covers the part of it that belongs to the outer ring.
    let depth = borders.reduce((sum, border) => sum + border.width, 0);
    ctx.lineJoin = "round";

    for (let index = borders.length - 1; index >= 0; index -= 1) {
      tracePhotoShape(ctx, object);
      ctx.lineWidth = depth * 2;
      ctx.strokeStyle = borders[index].color;
      ctx.stroke();
      depth -= borders[index].width;
    }

    ctx.restore();
  });
};

/* ---------- Barcodes and QR codes ---------- */

const ENCODERS = { qrcode, code128, code39, datamatrix, pdf417, ean13, upca };

/** Formats offered in the editor. `linear` ones are bars with text below. */
export const BARCODE_FORMATS = [
  {
    value: "qrcode",
    label: "QR code",
    linear: false,
    note: "Any text or link, up to a few thousand characters. Every phone camera reads it.",
  },
  {
    value: "code128",
    label: "Code 128",
    linear: true,
    note: "Letters, digits and symbols. The usual choice for ID numbers, library and attendance scanners.",
  },
  {
    value: "code39",
    label: "Code 39",
    linear: true,
    note: "Capital letters, digits and - . $ / + % space. Read by older scanners.",
  },
  {
    value: "datamatrix",
    label: "Data Matrix",
    linear: false,
    note: "A compact square code; fits more data in a small space than QR.",
  },
  {
    value: "pdf417",
    label: "PDF417",
    linear: false,
    note: "A wide stacked code that holds a lot of data, like on driving licences.",
  },
  {
    value: "ean13",
    label: "EAN-13",
    linear: true,
    note: "Exactly 12 or 13 digits. Retail product numbers.",
  },
  {
    value: "upca",
    label: "UPC-A",
    linear: true,
    note: "Exactly 11 or 12 digits. US retail product numbers.",
  },
];

const formatInfo = (format) => BARCODE_FORMATS.find((item) => item.value === format) || BARCODE_FORMATS[0];

const encodings = new Map();

const recorder = () => {
  const bars = [];
  const shapes = [];
  let current = [];

  return {
    setopts() {},
    scale() {
      return null;
    },
    measure(text, font, width, height) {
      return { width: text.length * width, ascent: height, descent: 0 };
    },
    init() {},
    // Same pixel rules as bwip-js's own canvas drawing.
    line(x0, y0, x1, y1, lw) {
      const width = Math.round(lw) || 1;
      const half = (width / 2) | 0;
      const left = Math.min(x0 | 0, x1 | 0);
      const right = Math.max(x0 | 0, x1 | 0);
      const top = Math.min(y0 | 0, y1 | 0);
      const bottom = Math.max(y0 | 0, y1 | 0);

      if (left === right) {
        bars.push([left - width + half, top, width, bottom - top + 1]);
      } else {
        bars.push([left, top - half, right - left + 1, width]);
      }
    },
    polygon(points) {
      current.push(points);
    },
    hexagon(points) {
      current.push(points);
    },
    ellipse() {},
    fill() {
      if (current.length) {
        shapes.push(current);
      }
      current = [];
    },
    text() {},
    end() {
      let minX = Infinity;
      let minY = Infinity;
      let maxX = -Infinity;
      let maxY = -Infinity;

      const grow = (x, y) => {
        minX = Math.min(minX, x);
        minY = Math.min(minY, y);
        maxX = Math.max(maxX, x);
        maxY = Math.max(maxY, y);
      };

      bars.forEach(([x, y, w, h]) => {
        grow(x, y);
        grow(x + w, y + h);
      });
      shapes.forEach((polygons) => polygons.forEach((points) => points.forEach(([x, y]) => grow(x, y))));

      return {
        bars,
        shapes,
        minX,
        minY,
        width: maxX - minX,
        height: maxY - minY,
      };
    },
  };
};

/** Encodes a value; returns the shapes, or { error } if it can't be encoded. */
export const encodeBarcode = (format, text, errorLevel = "M") => {
  const key = `${format}|${errorLevel}|${text}`;

  if (encodings.has(key)) {
    return encodings.get(key);
  }

  let result;

  try {
    const encoder = ENCODERS[format] || qrcode;
    const options = { bcid: format, text, scale: 4, height: 10 };

    if (format === "qrcode") {
      options.eclevel = errorLevel;
    }

    result = encoder(options, recorder());

    if (!(result.width > 0 && result.height > 0)) {
      result = { error: "Nothing to encode" };
    }
  } catch (error) {
    const message = String(error?.message || error).replace(/^bwipp\.\w+#\d+:\s*/, "");
    result = { error: message || "This value can't be encoded" };
  }

  // Keep memory bounded when generating thousands of cards.
  if (encodings.size > 400) {
    encodings.clear();
  }

  encodings.set(key, result);
  return result;
};

/** Text a barcode encodes for one record (same rules as a text box). */
export const barcodeValue = (object, record) => resolveText(object, record).trim();

/**
 * Draws a barcode box. Returns an error message if the value can't be
 * encoded in the chosen format (nothing is drawn then), otherwise null.
 */
export const drawBarcode = (ctx, object, value) => {
  if (!value) {
    return null;
  }

  const info = formatInfo(object.format);
  const code = encodeBarcode(info.value, value, object.errorLevel || "M");

  if (code.error) {
    return code.error;
  }

  withObjectTransform(ctx, object, () => {
    const { width, height } = object;

    if (object.backgroundColor) {
      ctx.fillStyle = object.backgroundColor;
      ctx.fillRect(0, 0, width, height);
    }

    // White space around the code helps scanners (the "quiet zone").
    const pad = object.backgroundColor ? Math.min(width, height) * 0.06 : 0;
    const showText = info.linear && object.showText !== false;
    const fontSize = Math.max(MIN_FONT_SIZE, object.fontSize || 24);
    const textHeight = showText ? fontSize * 1.25 : 0;

    let areaX = pad;
    let areaY = pad;
    const areaWidth = Math.max(1, width - pad * 2);
    const areaHeight = Math.max(1, height - pad * 2 - textHeight);
    let scaleX;
    let scaleY;

    if (info.linear) {
      scaleX = areaWidth / code.width;
      scaleY = areaHeight / code.height;
    } else {
      // 2D codes keep their shape, centred in the box.
      const scale = Math.min(areaWidth / code.width, areaHeight / code.height);
      scaleX = scale;
      scaleY = scale;
      areaX += (areaWidth - code.width * scale) / 2;
      areaY += (areaHeight - code.height * scale) / 2;
    }

    ctx.fillStyle = object.color || "#000000";

    code.bars.forEach(([x, y, w, h]) => {
      ctx.fillRect(
        areaX + (x - code.minX) * scaleX,
        areaY + (y - code.minY) * scaleY,
        w * scaleX,
        h * scaleY,
      );
    });

    code.shapes.forEach((polygons) => {
      ctx.beginPath();
      polygons.forEach((points) => {
        points.forEach(([x, y], index) => {
          const px = areaX + (x - code.minX) * scaleX;
          const py = areaY + (y - code.minY) * scaleY;

          if (index === 0) {
            ctx.moveTo(px, py);
          } else {
            ctx.lineTo(px, py);
          }
        });
        ctx.closePath();
      });
      ctx.fill();
    });

    if (showText) {
      ctx.font = fontString(object, fontSize);
      ctx.textAlign = "center";
      ctx.textBaseline = "alphabetic";
      ctx.fillText(value, width / 2, height - pad - fontSize * 0.25, width - pad * 2);
    }
  });

  return null;
};

/* ---------- Whole card ---------- */

/** Objects on one side of the card ("front" is the default). */
export const objectsOnSide = (objects, side = "front") =>
  objects.filter((object) => (object.side || "front") === side);

/**
 * Draws one full card side.
 * getPhoto(object) returns the decoded image for an image box, or null.
 * Returns how many barcodes couldn't be encoded.
 */
export const drawCard = (ctx, { width, height, background, objects, record, getPhoto }) => {
  let badCodes = 0;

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
    } else if (object.type === "barcode") {
      if (drawBarcode(ctx, object, barcodeValue(object, record))) {
        badCodes += 1;
      }
    }
  }

  ctx.restore();
  return badCodes;
};
