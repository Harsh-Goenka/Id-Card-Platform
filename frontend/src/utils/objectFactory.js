import { v4 as uuid } from "uuid";

// New boxes are sized relative to the card so they look right at any size.
const DEFAULT_CARD = { width: 638, height: 1016 };

// Effects start switched off, with sensible sizes ready for when they're on.
const TEXT_EFFECTS = (fontSize) => ({
  strokeWidth: 0,
  strokeColor: "#FFFFFF",
  shadow: false,
  shadowColor: "#000000",
  shadowOpacity: 0.5,
  shadowBlur: Math.round(fontSize * 0.15),
  shadowOffsetX: Math.round(fontSize * 0.06),
  shadowOffsetY: Math.round(fontSize * 0.06),
  glow: false,
  glowColor: "#FFFFFF",
  glowSize: Math.round(fontSize * 0.3),
  reflection: false,
  reflectionOpacity: 0.35,
  reflectionGap: 0,
});

export function createTextObject(card = DEFAULT_CARD) {
  const width = Math.round(card.width * 0.7);
  const fontSize = Math.max(12, Math.round(Math.min(card.width, card.height) * 0.05));

  return {
    id: uuid(),
    type: "text",
    x: Math.round((card.width - width) / 2),
    y: Math.round(card.height * 0.45),
    width,
    height: Math.round(fontSize * 1.5),
    rotation: 0,
    binding: "",
    staticText: "",
    fontFamily: "Inter",
    fontSize,
    bold: false,
    italic: false,
    underline: false,
    color: "#262523",
    textAlign: "center",
    textMode: "fit",
    ...TEXT_EFFECTS(fontSize),
  };
}

export function createImageObject(card = DEFAULT_CARD) {
  const width = Math.round(Math.min(card.width, card.height) * 0.35);
  const height = Math.round(width * 1.25);

  return {
    id: uuid(),
    type: "image",
    x: Math.round((card.width - width) / 2),
    y: Math.round(card.height * 0.15),
    width,
    height,
    rotation: 0,
    binding: "",
    fitMode: "cover",
    borderWidth: 0,
    borderColor: "#FFFFFF",
    cornerRadius: 0,
  };
}

/** A QR code (default) or barcode, filled from a column like a text box. */
export function createBarcodeObject(card = DEFAULT_CARD, format = "qrcode") {
  const short = Math.min(card.width, card.height);
  const linear = format !== "qrcode" && format !== "datamatrix" && format !== "pdf417";
  const width = Math.round(linear ? card.width * 0.6 : short * 0.3);
  const height = Math.round(linear ? short * 0.2 : width);

  return {
    id: uuid(),
    type: "barcode",
    x: Math.round((card.width - width) / 2),
    y: Math.round(card.height * 0.7),
    width,
    height,
    rotation: 0,
    binding: "",
    staticText: "",
    format,
    errorLevel: "M",
    showText: true,
    color: "#000000",
    backgroundColor: "#FFFFFF",
    fontFamily: "Inter",
    fontSize: Math.max(12, Math.round(short * 0.035)),
    bold: false,
    italic: false,
  };
}
