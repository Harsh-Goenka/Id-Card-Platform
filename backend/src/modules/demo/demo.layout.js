/**
 * Design of the sample project's card. Shared by the asset generator
 * (scripts/generate-demo-assets.js), which draws the static background,
 * and by the demo service, which places the bound fields on top of it.
 *
 * Coordinates are in card pixels: 54 x 86 mm at 300 DPI = 638 x 1016 px.
 * Text fields are drawn with their baseline at y + fontSize.
 */

/**
 * Bump when the sample design changes: existing sample projects are then
 * reset to the new design, and browsers reload the new background file.
 */
export const SAMPLE_VERSION = 2;
export const SAMPLE_TEMPLATE = "template-front-v2.jpg";

export const CARD = {
  width: 54,
  height: 86,
  dpi: 300,
  unit: "mm",
};

export const CARD_PIXELS = {
  width: 638,
  height: 1016,
};

export const BRAND = {
  primary: "#596357",
  accent: "#C6B9A7",
  border: "#E6DED2",
  heading: "#262523",
  muted: "#7D7770",
  surface: "#FCFBF8",
};

export const PHOTO_FRAME = {
  x: 214,
  y: 262,
  width: 210,
  height: 260,
};

export const DETAIL_ROWS = [
  { label: "STUDENT ID", binding: "Student ID", y: 712, fontSize: 24 },
  { label: "BATCH", binding: "Batch", y: 764, fontSize: 24 },
  { label: "DATE OF BIRTH", binding: "Date of Birth", y: 816, fontSize: 24 },
  { label: "BLOOD GROUP", binding: "Blood Group", y: 868, fontSize: 24 },
];

export const FOOTER = {
  top: 940,
};

const text = (id, fields) => ({
  id,
  type: "text",
  rotation: 0,
  binding: "",
  staticText: "",
  fontFamily: "Inter",
  bold: false,
  italic: false,
  underline: false,
  color: BRAND.heading,
  textAlign: "left",
  textMode: "normal",
  ...fields,
});

export const buildSampleLayout = () => [
  {
    id: "sample-photo",
    type: "image",
    ...PHOTO_FRAME,
    rotation: 0,
    binding: "Student ID",
    fitMode: "cover",
    borderWidth: 7,
    borderColor: BRAND.accent,
    cornerRadius: 22,
  },
  text("sample-name", {
    x: 40,
    y: 552,
    width: 558,
    height: 56,
    binding: "Full Name",
    fontSize: 40,
    bold: true,
    textAlign: "center",
    textMode: "fit",
  }),
  text("sample-course", {
    x: 40,
    y: 612,
    width: 558,
    height: 40,
    binding: "Course",
    fontSize: 24,
    color: BRAND.primary,
    textAlign: "center",
    textMode: "fit",
  }),
  ...DETAIL_ROWS.map((row) =>
    text(`sample-${row.binding.toLowerCase().replace(/\s+/g, "-")}`, {
      x: 290,
      y: row.y,
      width: 278,
      height: 36,
      binding: row.binding,
      fontSize: row.fontSize,
      bold: true,
      textMode: "fit",
    })
  ),
  text("sample-valid-till", {
    x: 40,
    y: FOOTER.top + 36,
    width: 250,
    height: 34,
    binding: "Valid Till",
    fontSize: 24,
    bold: true,
    color: "#FFFFFF",
  }),
  {
    // Scans as the student's ID, like a library or attendance card.
    id: "sample-barcode",
    type: "barcode",
    x: 368,
    y: FOOTER.top + 12,
    width: 236,
    height: 52,
    rotation: 0,
    binding: "Student ID",
    staticText: "",
    format: "code128",
    errorLevel: "M",
    showText: false,
    color: "#262523",
    backgroundColor: "#FFFFFF",
    fontFamily: "Inter",
    fontSize: 18,
    bold: false,
    italic: false,
  },
];
