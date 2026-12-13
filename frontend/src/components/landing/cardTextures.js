/**
 * Draws the hero's sample ID cards onto canvases, used as textures by the
 * 3D card. The QR code and barcode come from the app's own renderer, so
 * they scan exactly like generated cards do.
 */
import { drawBarcode } from "../../lib/render/cardRenderer";

export const CARD_W = 1024;
export const CARD_H = Math.round(1024 / 1.585); // CR80 proportions
const RADIUS = 38;

export const INK = "#1F2420";
export const SAGE = "#4A5446";
const MUTED = "#6B6D67";
const DISPLAY = '"Bricolage Grotesque Variable", "Inter", sans-serif';
const BODY = '"Inter", sans-serif';

/** Sample rows: the hero's spreadsheet and the cards made from it. */
export const SAMPLE_ROWS = [
  { id: "MC24-0417", name: "Aarav Mehta", course: "B.Des Communication", valid: "06/2028", blood: "B+", tint: "#DCD5C9" },
  { id: "MC24-0418", name: "Ananya Iyer", course: "B.Sc Computer Science", valid: "06/2027", blood: "O+", tint: "#E3D9CC" },
  { id: "MC24-0419", name: "Kabir Singh Rathore", course: "B.Arch", valid: "06/2029", blood: "A-", tint: "#D5DCCF" },
  { id: "MC24-0420", name: "Meera Krishnan", course: "M.A Illustration", valid: "06/2026", blood: "AB+", tint: "#E0D7D0" },
  { id: "MC24-0421", name: "Rohan Deshpande", course: "B.Com Finance", valid: "06/2027", blood: "O-", tint: "#D9D9CF" },
  { id: "MC24-0422", name: "Ishita Banerjee", course: "B.Des Product", valid: "06/2028", blood: "A+", tint: "#E6DFD2" },
];

const makeCanvas = () => {
  const canvas = document.createElement("canvas");
  canvas.width = CARD_W;
  canvas.height = CARD_H;
  return canvas;
};

const roundRect = (ctx, x, y, w, h, r) => {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
};

/** Clips to the card's rounded outline so the texture's corners are see-through. */
const cardClip = (ctx) => {
  roundRect(ctx, 0, 0, CARD_W, CARD_H, RADIUS);
  ctx.clip();
};

const portrait = (ctx, x, y, w, h, tint) => {
  ctx.save();
  roundRect(ctx, x, y, w, h, 22);
  ctx.clip();
  ctx.fillStyle = tint;
  ctx.fillRect(x, y, w, h);
  // A simple head-and-shoulders silhouette, darker tone of the tint.
  ctx.fillStyle = "rgba(23,33,29,0.16)";
  ctx.beginPath();
  ctx.arc(x + w / 2, y + h * 0.4, w * 0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(x + w / 2, y + h * 1.02, w * 0.42, h * 0.36, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
};

const logo = (ctx, x, y, color) => {
  ctx.fillStyle = color;
  roundRect(ctx, x, y, 44, 44, 12);
  ctx.fill();
  ctx.fillStyle = color === "#FFFFFF" ? SAGE : "#FFFFFF";
  ctx.beginPath();
  ctx.moveTo(x + 12, y + 31);
  ctx.lineTo(x + 22, y + 12);
  ctx.lineTo(x + 32, y + 31);
  ctx.closePath();
  ctx.fill();
};

export const drawFront = (row) => {
  const canvas = makeCanvas();
  const ctx = canvas.getContext("2d");
  cardClip(ctx);

  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, CARD_W, CARD_H);

  // Header
  logo(ctx, 56, 44, SAGE);
  ctx.fillStyle = INK;
  ctx.font = `600 30px ${DISPLAY}`;
  ctx.textBaseline = "middle";
  ctx.fillText("Meridian Institute of Design", 116, 66);
  ctx.fillStyle = MUTED;
  ctx.font = `500 22px ${BODY}`;
  ctx.textAlign = "right";
  ctx.fillText("Student card", CARD_W - 56, 66);
  ctx.textAlign = "left";

  portrait(ctx, 56, 128, 236, 296, row.tint);

  // Name and course
  ctx.fillStyle = INK;
  ctx.font = `600 54px ${DISPLAY}`;
  ctx.textBaseline = "alphabetic";
  ctx.fillText(row.name, 328, 186);
  ctx.fillStyle = MUTED;
  ctx.font = `400 27px ${BODY}`;
  ctx.fillText(row.course, 330, 230);

  // Details
  const fields = [
    ["Student ID", row.id],
    ["Valid until", row.valid],
    ["Blood group", row.blood],
  ];
  fields.forEach(([label, value], index) => {
    const y = 300 + index * 46;
    ctx.fillStyle = MUTED;
    ctx.font = `400 22px ${BODY}`;
    ctx.fillText(label, 330, y);
    ctx.fillStyle = INK;
    ctx.font = `500 24px ${BODY}`;
    ctx.fillText(value, 480, y);
  });

  // QR code with the student ID
  drawBarcode(
    ctx,
    { x: CARD_W - 56 - 164, y: 260, width: 164, height: 164, rotation: 0, format: "qrcode", errorLevel: "M", backgroundColor: "#FFFFFF", color: INK },
    row.id
  );

  // Footer band
  ctx.fillStyle = SAGE;
  ctx.fillRect(0, CARD_H - 92, CARD_W, 92);
  // A thin sand foil line above the band
  ctx.fillStyle = "#C6B9A7";
  ctx.fillRect(0, CARD_H - 98, CARD_W, 6);
  ctx.fillStyle = "#FFFFFF";
  ctx.font = `500 22px ${BODY}`;
  ctx.textBaseline = "middle";
  ctx.fillText("Made with Card Engine", 56, CARD_H - 46);
  ctx.textAlign = "right";
  ctx.fillText("2024 – 2028", CARD_W - 56, CARD_H - 46);
  ctx.textAlign = "left";

  return canvas;
};

export const drawBack = () => {
  const canvas = makeCanvas();
  const ctx = canvas.getContext("2d");
  cardClip(ctx);

  ctx.fillStyle = SAGE;
  ctx.fillRect(0, 0, CARD_W, CARD_H);

  logo(ctx, 56, 52, "#FFFFFF");
  ctx.fillStyle = "#FFFFFF";
  ctx.font = `600 30px ${DISPLAY}`;
  ctx.textBaseline = "middle";
  ctx.fillText("Meridian Institute of Design", 116, 74);

  ctx.font = `400 25px ${BODY}`;
  ctx.fillStyle = "rgba(255,255,255,0.82)";
  ["This card stays the property of the college.", "If found, please return it to the front office."].forEach(
    (line, index) => ctx.fillText(line, 56, 168 + index * 40)
  );

  // White panel holding a real Code 128 barcode
  ctx.fillStyle = "#FFFFFF";
  roundRect(ctx, 56, 290, CARD_W - 112, 190, 18);
  ctx.fill();
  drawBarcode(
    ctx,
    { x: 96, y: 312, width: CARD_W - 192, height: 146, rotation: 0, format: "code128", backgroundColor: "#FFFFFF", color: INK, showText: true, fontSize: 24, fontFamily: "Inter" },
    "MERIDIAN-2028"
  );

  return canvas;
};

/** Waits for the fonts the textures use, so the first frame isn't drawn in a fallback face. */
export const loadCardFonts = () =>
  Promise.all([
    document.fonts.load(`600 54px "Bricolage Grotesque Variable"`),
    document.fonts.load(`500 24px "Inter"`),
    document.fonts.load(`400 24px "Inter"`),
  ]).catch(() => {});
