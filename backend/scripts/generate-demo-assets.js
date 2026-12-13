/**
 * Generates the assets used by the sample ("demo") project:
 *
 *   frontend/public/demo/students.xlsx        – student records (all values stored as text)
 *   frontend/public/demo/template-front.jpg   – card background design (54 x 86 mm @ 300 DPI)
 *   frontend/public/demo/photos/<ID>.jpg      – illustrated avatars, named after the Student ID
 *
 * All people are fictional and all photos are drawn illustrations.
 *
 * Bump SAMPLE_TEMPLATE / SAMPLE_VERSION in demo.layout.js after changing them.
 *
 * Usage (from /backend):  node scripts/generate-demo-assets.js
 */

import fs from "fs/promises";
import path from "path";
import { fileURLToPath } from "url";
import ExcelJS from "exceljs";
import { createCanvas } from "@napi-rs/canvas";

import {
  CARD_PIXELS,
  PHOTO_FRAME,
  DETAIL_ROWS,
  FOOTER,
  BRAND,
  SAMPLE_TEMPLATE,
} from "../src/modules/demo/demo.layout.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DEMO_DIR = path.join(__dirname, "..", "..", "frontend", "public", "demo");
const PHOTOS_DIR = path.join(DEMO_DIR, "photos");

const FONT = "Arial, Helvetica, sans-serif";

/* ------------------------------------------------------------------ */
/* Data                                                                */
/* ------------------------------------------------------------------ */

// Fictional students of the "Card Engine Academy of Heroes": comic-book
// heroes' everyday names, with plain illustrated avatars (no character art).
// [name, gender(f/m), course, batch start year, dob, blood group]
const PEOPLE = [
  ["Peter Parker", "m", "B.Sc Physics", 2023, "10 Aug 2005", "AB+"],
  ["Diana Prince", "f", "BA Ancient History", 2022, "22 Mar 2004", "O+"],
  ["Bruce Wayne", "m", "MBA Corporate Strategy", 2024, "19 Feb 2006", "AB-"],
  ["Natasha Romanoff", "f", "BA International Relations", 2023, "22 Nov 2005", "A+"],
  ["Tony Stark", "m", "B.Tech Mechanical", 2022, "29 May 2004", "B+"],
  ["Wanda Maximoff", "f", "B.Sc Psychology", 2024, "16 Feb 2006", "O-"],
  ["Clark Kent", "m", "BA Journalism", 2023, "18 Jun 2005", "O+"],
  ["Carol Danvers", "f", "B.Tech Aerospace", 2022, "24 Apr 2004", "A-"],
  ["Barry Allen", "m", "B.Sc Forensic Science", 2024, "14 Mar 2006", "B+"],
  ["Shuri", "f", "B.Tech Robotics", 2023, "01 Jan 2005", "A+"],
  ["Steve Rogers", "m", "BA Military History", 2022, "04 Jul 2004", "O+"],
  ["Barbara Gordon", "f", "B.Tech Computer Science", 2024, "05 Dec 2006", "B-"],
  ["Bruce Banner", "m", "B.Sc Nuclear Physics", 2023, "18 Dec 2005", "AB+"],
  ["Selina Kyle", "f", "B.Des Jewellery Design", 2022, "17 Mar 2004", "A+"],
  ["Arthur Curry", "m", "B.Sc Marine Biology", 2024, "29 Jan 2006", "O-"],
  ["Jean Grey", "f", "B.Sc Neuroscience", 2023, "11 Sep 2005", "B+"],
  ["Hal Jordan", "m", "B.Tech Aeronautics", 2022, "20 Feb 2004", "A-"],
  ["Kamala Khan", "f", "B.Tech Computer Science", 2024, "26 Jul 2006", "O+"],
  ["Stephen Strange", "m", "MBBS Medicine", 2023, "18 Nov 2005", "AB-"],
  ["Kara Danvers", "f", "BA Mass Communication", 2022, "08 Jun 2004", "B+"],
  ["T'Challa Udaku", "m", "B.Sc Materials Science", 2024, "16 Feb 2006", "A+"],
  ["Harleen Frances Quinzel", "f", "MA Clinical Psychology", 2023, "13 Apr 2005", "B-"],
  ["Victor Stone", "m", "B.Tech Artificial Intelligence", 2022, "29 Jun 2004", "O+"],
  ["Scott Lang", "m", "B.Tech Electrical", 2024, "06 Apr 2006", "A-"],
];

const STUDENTS = PEOPLE.map(([name, gender, course, start, dob, blood], i) => ({
  id: `CE${String(start).slice(2)}${String(i + 1).padStart(3, "0")}`,
  name,
  gender,
  course,
  batch: `${start} – ${start + 4}`,
  dob,
  blood,
  validTill: `Jun ${start + 4}`,
}));

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

const roundRect = (ctx, x, y, w, h, r) => {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
};

const spacedText = (ctx, text, x, y, spacing, align = "left") => {
  const chars = [...text];
  const width =
    chars.reduce((sum, c) => sum + ctx.measureText(c).width, 0) +
    spacing * (chars.length - 1);
  let cursor = align === "center" ? x - width / 2 : x;
  ctx.textAlign = "left";
  for (const c of chars) {
    ctx.fillText(c, cursor, y);
    cursor += ctx.measureText(c).width + spacing;
  }
};

// Deterministic pseudo-random generator so the assets are reproducible.
const seeded = (seed) => () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};

/* ------------------------------------------------------------------ */
/* Excel                                                               */
/* ------------------------------------------------------------------ */

const writeExcel = async () => {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet("Students");

  sheet.columns = [
    { header: "Student ID", key: "id", width: 14 },
    { header: "Full Name", key: "name", width: 32 },
    { header: "Course", key: "course", width: 36 },
    { header: "Batch", key: "batch", width: 14 },
    { header: "Date of Birth", key: "dob", width: 16 },
    { header: "Blood Group", key: "blood", width: 13 },
    { header: "Valid Till", key: "validTill", width: 12 },
  ];

  STUDENTS.forEach((s) => sheet.addRow(s));

  sheet.getRow(1).font = { bold: true, color: { argb: "FFFFFFFF" } };
  sheet.getRow(1).fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FF596357" },
  };
  sheet.views = [{ state: "frozen", ySplit: 1 }];

  await workbook.xlsx.writeFile(path.join(DEMO_DIR, "students.xlsx"));
};

/* ------------------------------------------------------------------ */
/* Card template                                                       */
/* ------------------------------------------------------------------ */

const writeTemplate = async () => {
  const { width: W, height: H } = CARD_PIXELS;
  const canvas = createCanvas(W, H);
  const ctx = canvas.getContext("2d");

  // Base + dot grid (mirrors the site's background)
  ctx.fillStyle = BRAND.surface;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = "rgba(38,37,35,0.06)";
  for (let y = 14; y < H; y += 28) {
    for (let x = 14; x < W; x += 28) {
      ctx.beginPath();
      ctx.arc(x, y, 1.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Header with curved bottom edge
  const headerBottom = 330;
  ctx.fillStyle = BRAND.primary;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(W, 0);
  ctx.lineTo(W, headerBottom - 60);
  ctx.quadraticCurveTo(W / 2, headerBottom + 40, 0, headerBottom - 60);
  ctx.closePath();
  ctx.fill();

  // Decorative circles in the header
  ctx.fillStyle = "rgba(255,255,255,0.06)";
  ctx.beginPath();
  ctx.arc(W - 40, 30, 150, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(30, 240, 90, 0, Math.PI * 2);
  ctx.fill();

  // Logo mark
  ctx.fillStyle = BRAND.accent;
  ctx.beginPath();
  ctx.arc(W / 2, 62, 32, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = BRAND.primary;
  ctx.font = `bold 26px ${FONT}`;
  ctx.textAlign = "center";
  ctx.fillText("CE", W / 2, 72);

  // Institution name
  ctx.fillStyle = "#FFFFFF";
  ctx.font = `bold 40px ${FONT}`;
  spacedText(ctx, "CARD ENGINE", W / 2, 148, 4, "center");
  ctx.fillStyle = BRAND.border;
  ctx.font = `600 17px ${FONT}`;
  spacedText(ctx, "ACADEMY OF HEROES", W / 2, 178, 3, "center");

  // "Student Identity Card" pill
  ctx.font = `bold 15px ${FONT}`;
  const pillW = 250;
  roundRect(ctx, (W - pillW) / 2, 196, pillW, 34, 17);
  ctx.fillStyle = BRAND.accent;
  ctx.fill();
  ctx.fillStyle = BRAND.heading;
  spacedText(ctx, "STUDENT IDENTITY CARD", W / 2, 218, 1.5, "center");

  // The photo box draws its own border and rounded corners, so the
  // background leaves that area plain.

  // Divider between name block and details
  ctx.strokeStyle = BRAND.border;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(70, 690);
  ctx.lineTo(W - 70, 690);
  ctx.stroke();

  // Detail labels (values are bound text fields)
  ctx.fillStyle = BRAND.muted;
  ctx.font = `bold 17px ${FONT}`;
  for (const row of DETAIL_ROWS) {
    spacedText(ctx, row.label, 70, row.y + row.fontSize, 1.5);
  }

  // Footer band
  ctx.fillStyle = BRAND.primary;
  ctx.fillRect(0, FOOTER.top, W, H - FOOTER.top);
  ctx.fillStyle = BRAND.accent;
  ctx.font = `bold 15px ${FONT}`;
  spacedText(ctx, "VALID TILL", 40, FOOTER.top + 30, 1.5);

  // The barcode in the footer is a real barcode box in the layout.

  await fs.writeFile(
    path.join(DEMO_DIR, SAMPLE_TEMPLATE),
    await canvas.encode("jpeg", 92)
  );
};

/* ------------------------------------------------------------------ */
/* Avatars                                                             */
/* ------------------------------------------------------------------ */

const BACKGROUNDS = ["#E6DED2", "#DCE3D8", "#E9E2EC", "#DDE6EC", "#EFE4D6", "#E2E8E0"];
const SKIN = ["#F1C9A5", "#E0AC84", "#C68863", "#A8714E", "#8D5A3B", "#F5D5B8"];
const HAIR = ["#2B211C", "#3B2A20", "#1E1A18", "#5A3B26", "#4A3426", "#151312"];
const SHIRTS = ["#596357", "#7D6B5A", "#3F5A6B", "#6B4F5A", "#87967B", "#495046", "#8A7A63"];

const drawAvatar = (student, index) => {
  const W = PHOTO_FRAME.width * 2;
  const H = PHOTO_FRAME.height * 2;
  const canvas = createCanvas(W, H);
  const ctx = canvas.getContext("2d");
  const rand = seeded(1000 + index * 97);
  const skin = SKIN[(index * 5 + 2) % SKIN.length];
  const hair = HAIR[(index * 7 + 3) % HAIR.length];
  const shirt = SHIRTS[index % SHIRTS.length];
  const isLongHair = student.gender === "f";

  // Background with soft vignette
  ctx.fillStyle = BACKGROUNDS[index % BACKGROUNDS.length];
  ctx.fillRect(0, 0, W, H);
  const glow = ctx.createRadialGradient(W / 2, H * 0.38, 40, W / 2, H * 0.45, W * 0.8);
  glow.addColorStop(0, "rgba(255,255,255,0.55)");
  glow.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  const cx = W / 2;
  const headY = H * 0.38;
  const headRX = W * 0.2;
  const headRY = W * 0.24;
  const shoulderTop = H * 0.7;

  // Long hair behind the head
  if (isLongHair) {
    ctx.fillStyle = hair;
    ctx.beginPath();
    ctx.ellipse(cx, headY + 46, headRX * 1.34, headRY * 1.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Neck
  ctx.fillStyle = skin;
  ctx.fillRect(cx - 34, headY + headRY * 0.6, 68, shoulderTop - headY);
  ctx.fillStyle = "rgba(0,0,0,0.1)";
  ctx.fillRect(cx - 34, headY + headRY * 0.8, 68, 22);

  // Shoulders / shirt
  ctx.fillStyle = shirt;
  ctx.beginPath();
  ctx.ellipse(cx, shoulderTop + H * 0.34, W * 0.5, H * 0.34, 0, 0, Math.PI * 2);
  ctx.fill();

  // Collar
  ctx.fillStyle = "#FFFFFF";
  ctx.beginPath();
  ctx.moveTo(cx - 64, shoulderTop + 6);
  ctx.lineTo(cx, shoulderTop + 52);
  ctx.lineTo(cx + 64, shoulderTop + 6);
  ctx.lineTo(cx + 34, shoulderTop - 4);
  ctx.lineTo(cx, shoulderTop + 26);
  ctx.lineTo(cx - 34, shoulderTop - 4);
  ctx.closePath();
  ctx.fill();

  // Ears
  ctx.fillStyle = skin;
  ctx.beginPath();
  ctx.ellipse(cx - headRX, headY + 8, 16, 24, 0, 0, Math.PI * 2);
  ctx.ellipse(cx + headRX, headY + 8, 16, 24, 0, 0, Math.PI * 2);
  ctx.fill();

  // Head
  ctx.beginPath();
  ctx.ellipse(cx, headY, headRX, headRY, 0, 0, Math.PI * 2);
  ctx.fill();

  // Hair on top: a slightly larger head shape, clipped above a side-swept fringe
  const sweep = rand() > 0.5 ? 1 : -1;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(W, 0);
  ctx.lineTo(W, headY - headRY * (sweep > 0 ? 0.2 : 0.5));
  ctx.quadraticCurveTo(
    cx + sweep * headRX * 0.2,
    headY - headRY * 0.15,
    0,
    headY - headRY * (sweep > 0 ? 0.5 : 0.2)
  );
  ctx.closePath();
  ctx.clip();
  ctx.fillStyle = hair;
  ctx.beginPath();
  ctx.ellipse(cx, headY - 8, headRX * 1.1, headRY * 1.08, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Eyebrows
  ctx.strokeStyle = hair;
  ctx.lineWidth = 6;
  ctx.lineCap = "round";
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(cx + side * 22, headY - 22);
    ctx.lineTo(cx + side * 50, headY - 26);
    ctx.stroke();
  }

  // Eyes
  ctx.fillStyle = "#231F1D";
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(cx + side * 36, headY, 7, 9, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Nose and smile
  ctx.strokeStyle = "rgba(60,35,25,0.35)";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(cx, headY + 8);
  ctx.quadraticCurveTo(cx - 8, headY + 34, cx + 4, headY + 38);
  ctx.stroke();

  ctx.strokeStyle = "#8C4A3C";
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(cx, headY + 46, 22, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();

  return canvas.encode("jpeg", 90);
};

/* ------------------------------------------------------------------ */

const main = async () => {
  await fs.rm(PHOTOS_DIR, { recursive: true, force: true });
  await fs.mkdir(PHOTOS_DIR, { recursive: true });

  await writeExcel();
  await writeTemplate();

  for (const [index, student] of STUDENTS.entries()) {
    await fs.writeFile(
      path.join(PHOTOS_DIR, `${student.id}.jpg`),
      await drawAvatar(student, index)
    );
  }

  console.log(`Demo assets written to ${DEMO_DIR} (${STUDENTS.length} students)`);
};

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
