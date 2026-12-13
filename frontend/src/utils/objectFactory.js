import { v4 as uuid } from "uuid";

// New boxes are sized relative to the card so they look right at any size.
const DEFAULT_CARD = { width: 638, height: 1016 };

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
  };
}
