/**
 * Auto layout: picks sensible columns from the spreadsheet, looks at the card
 * background to find the plain area to write on, and places a photo, the
 * name, the details and (optionally) a barcode there. Everything it makes is
 * ordinary boxes, so the user can move, restyle or delete them afterwards.
 *
 * It runs on the device in a few milliseconds: no AI service, no upload.
 */
import { v4 as uuid } from "uuid";

import { cellText, photoKey } from "../render/cardRenderer";

/* ---------- Understanding the columns ---------- */

const NAME = /(^|\b)(full\s*name|student\s*name|employee\s*name|name)(\b|$)/i;
const NOT_PERSON_NAME = /(father|mother|parent|guardian|school|college|institute|course|company|file|photo|image|user)/i;
const ID = /(^|\b)(id|roll|reg(istration)?|admission|enrol(l)?ment|emp(loyee)?\s*(no|code|id)?|code|number|no\.?)(\b|$)/i;
const PHOTO = /(photo|image|picture|pic|file)/i;
const USEFUL = /(course|class|section|batch|year|department|dept|designation|role|branch|programme|program|grade|dob|date\s*of\s*birth|birth|blood|valid|expiry|expires|phone|mobile|contact|emergency)/i;
const LONG = /(address|remarks|notes|comment|description|email)/i;

/** How many of the column's values name an uploaded photo (0 to 1). */
const photoMatchRate = (rows, column, photoKeys) => {
  if (!photoKeys?.size) return 0;
  const sample = rows.slice(0, 200);
  const hits = sample.filter((row) => photoKeys.has(photoKey(cellText(row, column)))).length;
  return sample.length ? hits / sample.length : 0;
};

const filledRate = (rows, column) => {
  const sample = rows.slice(0, 200);
  return sample.length ? sample.filter((row) => cellText(row, column)).length / sample.length : 0;
};

const averageLength = (rows, column) => {
  const values = rows.slice(0, 200).map((row) => cellText(row, column)).filter(Boolean);
  return values.length ? values.reduce((sum, value) => sum + value.length, 0) / values.length : 0;
};

/**
 * Suggests what to put on the card.
 * Returns { nameColumn, photoColumn, idColumn, columns: [{ name, role, checked, sample }] }.
 */
export const analyseColumns = (headers, rows, photoKeys) => {
  const scored = headers.map((header) => ({
    name: header,
    photoRate: photoMatchRate(rows, header, photoKeys),
    filled: filledRate(rows, header),
    length: averageLength(rows, header),
  }));

  const photoColumn =
    [...scored].sort((a, b) => b.photoRate - a.photoRate).find((column) => column.photoRate >= 0.3)?.name ||
    null;

  const nameColumn =
    scored.find((column) => /full\s*name/i.test(column.name))?.name ||
    scored.find((column) => NAME.test(column.name) && !NOT_PERSON_NAME.test(column.name))?.name ||
    null;

  const idColumn =
    (photoColumn && !PHOTO.test(photoColumn) ? photoColumn : null) ||
    scored.find((column) => ID.test(column.name) && column.name !== nameColumn)?.name ||
    null;

  const columns = scored.map((column) => {
    const role =
      column.name === nameColumn
        ? "name"
        : column.name === idColumn
          ? "id"
          : PHOTO.test(column.name) && column.name === photoColumn
            ? "photo"
            : "detail";

    const checked =
      column.filled > 0.5 &&
      role !== "photo" &&
      (role === "name" || role === "id" || (USEFUL.test(column.name) && !LONG.test(column.name) && column.length < 40));

    return {
      name: column.name,
      role,
      checked,
      sample: cellText(rows.find((row) => cellText(row, column.name)) || {}, column.name),
    };
  });

  // Never pre-tick more than 7 detail lines: a card has little room.
  let details = 0;
  columns.forEach((column) => {
    if (column.checked && column.role === "detail") {
      details += 1;
      if (details > 5) column.checked = false;
    }
  });

  return { nameColumn, photoColumn, idColumn, columns };
};

/* ---------- Understanding the background ---------- */

const luminance = (r, g, b) => (0.299 * r + 0.587 * g + 0.114 * b) / 255;

/**
 * Finds the calm part of the background (no header band, logo or footer)
 * and whether it is light or dark. Returns fractions of the card height.
 */
export const analyseBackground = (image) => {
  const fallback = { top: 0.06, bottom: 0.94, dark: false, sides: { left: 0.06, right: 0.94 } };

  if (!image) {
    return fallback;
  }

  try {
    const width = 48;
    const height = Math.max(8, Math.round((48 * image.height) / image.width));
    const canvas =
      typeof OffscreenCanvas !== "undefined"
        ? new OffscreenCanvas(width, height)
        : Object.assign(document.createElement("canvas"), { width, height });
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    ctx.drawImage(image, 0, 0, width, height);
    const { data } = ctx.getImageData(0, 0, width, height);

    // Average colour and roughness of each row of pixels.
    const rowsInfo = [];
    for (let y = 0; y < height; y += 1) {
      let sum = 0;
      let rough = 0;
      let previous = null;
      for (let x = 0; x < width; x += 1) {
        const i = (y * width + x) * 4;
        const lum = luminance(data[i], data[i + 1], data[i + 2]);
        sum += lum;
        if (previous !== null) rough += Math.abs(lum - previous);
        previous = lum;
      }
      rowsInfo.push({ lum: sum / width, rough: rough / width });
    }

    // The "body" colour is the most common row brightness.
    const sorted = rowsInfo.map((row) => row.lum).sort((a, b) => a - b);
    const body = sorted[Math.floor(sorted.length / 2)];
    const calm = rowsInfo.map((row) => Math.abs(row.lum - body) < 0.12 && row.rough < 0.05);

    // Longest run of calm rows.
    let best = { start: 0, length: 0 };
    let start = null;
    calm.forEach((isCalm, index) => {
      if (isCalm && start === null) start = index;
      if ((!isCalm || index === calm.length - 1) && start !== null) {
        const end = isCalm ? index + 1 : index;
        if (end - start > best.length) best = { start, length: end - start };
        start = null;
      }
    });

    // Too small a calm area means a busy design: use the whole card.
    if (best.length < height * 0.35) {
      return { ...fallback, dark: body < 0.45 };
    }

    return {
      top: Math.max(0.03, best.start / height + 0.02),
      bottom: Math.min(0.97, (best.start + best.length) / height - 0.02),
      dark: body < 0.45,
      sides: fallback.sides,
    };
  } catch {
    return fallback;
  }
};

/* ---------- Placing the boxes ---------- */

const textBox = (fields) => ({
  id: uuid(),
  type: "text",
  rotation: 0,
  binding: "",
  staticText: "",
  fontFamily: "Inter",
  bold: false,
  italic: false,
  underline: false,
  textAlign: "left",
  textMode: "fit",
  strokeWidth: 0,
  strokeColor: "#FFFFFF",
  shadow: false,
  shadowColor: "#000000",
  shadowOpacity: 0.5,
  shadowBlur: 4,
  shadowOffsetX: 2,
  shadowOffsetY: 2,
  glow: false,
  glowColor: "#FFFFFF",
  glowSize: 8,
  reflection: false,
  reflectionOpacity: 0.35,
  reflectionGap: 0,
  ...fields,
});

const round = (value) => Math.round(value * 100) / 100;

/**
 * Builds the boxes.
 * card: { width, height } in pixels.
 * choice: { nameColumn, photoColumn, details: [column], labels, code: "none"|"qrcode"|"code128", codeColumn }
 * area: from analyseBackground.
 */
export const buildAutoLayout = (card, choice, area) => {
  const W = card.width;
  const H = card.height;
  const wide = W > H;
  const ink = area.dark ? "#FFFFFF" : "#262523";
  const muteHex = area.dark ? "#E8E4DE" : "#6B655E";

  const left = W * 0.06;
  const right = W * 0.94;
  const top = H * area.top;
  const bottom = H * area.bottom;
  const areaHeight = bottom - top;

  const details = choice.details;
  const hasPhoto = Boolean(choice.photoColumn);
  const hasName = Boolean(choice.nameColumn);
  const code = choice.code !== "none" && choice.codeColumn ? choice.code : null;
  const objects = [];

  // Text sizes come from the card's short side, then shrink until everything fits.
  const short = Math.min(W, H);
  let scale = 1;

  const plan = (s) => {
    const nameSize = short * 0.085 * s;
    const detailSize = short * 0.05 * s;
    const line = detailSize * 1.55;
    return { nameSize, detailSize, line };
  };

  if (!wide) {
    /* Upright card: photo, name, details, code, from top to bottom. */
    const fits = (s) => {
      const { nameSize, line } = plan(s);
      const photoH = hasPhoto ? Math.min(areaHeight * 0.42, W * 0.42 * 1.25) : 0;
      const codeH = code ? (code === "qrcode" ? W * 0.2 : W * 0.12) : 0;
      return (
        photoH +
        (hasPhoto ? areaHeight * 0.03 : 0) +
        (hasName ? nameSize * 1.5 : 0) +
        details.length * line +
        (code ? codeH + areaHeight * 0.03 : 0) <=
        areaHeight
      );
    };
    while (scale > 0.45 && !fits(scale)) scale -= 0.05;

    const { nameSize, detailSize, line } = plan(scale);
    let y = top;

    if (hasPhoto) {
      const photoH = Math.min(areaHeight * 0.42, W * 0.42 * 1.25);
      const photoW = photoH * 0.8;
      objects.push({
        id: uuid(),
        type: "image",
        x: round((W - photoW) / 2),
        y: round(y),
        width: round(photoW),
        height: round(photoH),
        rotation: 0,
        binding: choice.photoColumn,
        fitMode: "cover",
        shape: "rect",
        cornerRadius: round(photoW * 0.08),
        borderWidth: round(short * 0.012),
        borderColor: area.dark ? "#FFFFFF" : "#C6B9A7",
      });
      y += photoH + areaHeight * 0.03;
    }

    if (hasName) {
      objects.push(
        textBox({
          x: round(left),
          y: round(y),
          width: round(right - left),
          height: round(nameSize * 1.4),
          binding: choice.nameColumn,
          fontSize: round(nameSize),
          bold: true,
          color: ink,
          textAlign: "center",
        })
      );
      y += nameSize * 1.5;
    }

    details.forEach((column) => {
      if (choice.labels) {
        const labelWidth = labelColumnWidth(details, detailSize, right - left);
        objects.push(
          textBox({
            x: round(left),
            y: round(y),
            width: round(labelWidth - W * 0.015),
            height: round(detailSize * 1.4),
            staticText: column.toUpperCase(),
            fontSize: round(detailSize * 0.78),
            bold: true,
            color: muteHex,
          }),
          textBox({
            x: round(left + labelWidth),
            y: round(y),
            width: round(right - left - labelWidth),
            height: round(detailSize * 1.4),
            binding: column,
            fontSize: round(detailSize),
            bold: true,
            color: ink,
          })
        );
      } else {
        objects.push(
          textBox({
            x: round(left),
            y: round(y),
            width: round(right - left),
            height: round(detailSize * 1.4),
            binding: column,
            fontSize: round(detailSize),
            color: ink,
            textAlign: "center",
          })
        );
      }
      y += line;
    });

    if (code) {
      const codeW = code === "qrcode" ? W * 0.2 : W * 0.6;
      const codeH = code === "qrcode" ? codeW : W * 0.12;
      objects.push(barcodeBox(code, choice.codeColumn, (W - codeW) / 2, Math.min(bottom - codeH, y + areaHeight * 0.03), codeW, codeH, short));
    }
  } else {
    /* Wide card: photo on the left, text on the right. */
    const photoH = hasPhoto ? Math.min(areaHeight * 0.9, W * 0.3 * 1.25) : 0;
    const photoW = photoH * 0.8;
    const textLeft = hasPhoto ? left + photoW + W * 0.04 : left;
    const codeSize = code === "qrcode" ? Math.min(areaHeight * 0.4, W * 0.16) : 0;
    const textRight = code === "qrcode" ? right - codeSize - W * 0.03 : right;
    const barH = code === "code128" ? areaHeight * 0.16 : 0;

    const fits = (s) => {
      const { nameSize, line } = plan(s);
      return (hasName ? nameSize * 1.5 : 0) + details.length * line + (barH ? barH + areaHeight * 0.04 : 0) <= areaHeight;
    };
    while (scale > 0.45 && !fits(scale)) scale -= 0.05;
    const { nameSize, detailSize, line } = plan(scale);

    if (hasPhoto) {
      objects.push({
        id: uuid(),
        type: "image",
        x: round(left),
        y: round(top + (areaHeight - photoH) / 2),
        width: round(photoW),
        height: round(photoH),
        rotation: 0,
        binding: choice.photoColumn,
        fitMode: "cover",
        shape: "rect",
        cornerRadius: round(photoW * 0.08),
        borderWidth: round(short * 0.012),
        borderColor: area.dark ? "#FFFFFF" : "#C6B9A7",
      });
    }

    const blockHeight = (hasName ? nameSize * 1.5 : 0) + details.length * line + (barH ? barH + areaHeight * 0.04 : 0);
    let y = top + Math.max(0, (areaHeight - blockHeight) / 2);
    const textWidth = textRight - textLeft;

    if (hasName) {
      objects.push(
        textBox({
          x: round(textLeft),
          y: round(y),
          width: round(right - textLeft),
          height: round(nameSize * 1.4),
          binding: choice.nameColumn,
          fontSize: round(nameSize),
          bold: true,
          color: ink,
        })
      );
      y += nameSize * 1.5;
    }

    details.forEach((column) => {
      if (choice.labels) {
        const labelWidth = labelColumnWidth(details, detailSize, textWidth);
        objects.push(
          textBox({
            x: round(textLeft),
            y: round(y),
            width: round(labelWidth - W * 0.015),
            height: round(detailSize * 1.4),
            staticText: column.toUpperCase(),
            fontSize: round(detailSize * 0.78),
            bold: true,
            color: muteHex,
          }),
          textBox({
            x: round(textLeft + labelWidth),
            y: round(y),
            width: round(textWidth - labelWidth),
            height: round(detailSize * 1.4),
            binding: column,
            fontSize: round(detailSize),
            bold: true,
            color: ink,
          })
        );
      } else {
        objects.push(
          textBox({
            x: round(textLeft),
            y: round(y),
            width: round(textWidth),
            height: round(detailSize * 1.4),
            binding: column,
            fontSize: round(detailSize),
            color: ink,
          })
        );
      }
      y += line;
    });

    if (code === "qrcode") {
      objects.push(barcodeBox(code, choice.codeColumn, right - codeSize, bottom - codeSize, codeSize, codeSize, short));
    } else if (code) {
      objects.push(barcodeBox(code, choice.codeColumn, textLeft, y + areaHeight * 0.04, Math.min(textWidth, W * 0.45), barH, short));
    }
  }

  return objects;
};

/** Wide enough for the longest label in capitals, but never more than half the text area. */
const labelColumnWidth = (columns, detailSize, available) => {
  const longest = Math.max(...columns.map((column) => column.length), 4);
  const wanted = longest * detailSize * 0.78 * 0.68 + detailSize;
  return Math.min(available * 0.5, Math.max(available * 0.28, wanted));
};

const barcodeBox = (format, column, x, y, width, height, short) => ({
  id: uuid(),
  type: "barcode",
  x: round(x),
  y: round(y),
  width: round(width),
  height: round(height),
  rotation: 0,
  binding: column,
  staticText: "",
  format,
  errorLevel: "M",
  showText: format !== "qrcode",
  color: "#000000",
  backgroundColor: "#FFFFFF",
  fontFamily: "Inter",
  fontSize: round(Math.max(12, short * 0.03)),
  bold: false,
  italic: false,
});
