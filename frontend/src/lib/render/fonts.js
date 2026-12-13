/**
 * Fonts bundled with the site (open-licence, self-hosted), so cards look
 * the same on every device and inside generation workers, which can't use
 * the page's CSS fonts.
 */
const FILES = import.meta.glob(
  "/node_modules/@fontsource/*/files/*-latin-{400,700}-{normal,italic}.woff2",
  { query: "?url", import: "default", eager: true }
);

export const BUNDLED_FONTS = [
  { family: "Inter", id: "inter", note: "Clean, modern" },
  { family: "Roboto", id: "roboto", note: "Neutral" },
  { family: "Open Sans", id: "open-sans", note: "Friendly, very legible" },
  { family: "Lato", id: "lato", note: "Soft, professional" },
  { family: "Montserrat", id: "montserrat", note: "Bold headings" },
  { family: "Poppins", id: "poppins", note: "Geometric" },
  { family: "Barlow", id: "barlow", note: "Compact, technical" },
  { family: "Roboto Condensed", id: "roboto-condensed", note: "Fits long names" },
  { family: "Oswald", id: "oswald", note: "Tall, condensed titles" },
  { family: "Source Serif 4", id: "source-serif-4", note: "Formal serif" },
];

// Installed on practically every computer and phone.
export const SYSTEM_FONTS = ["Arial", "Georgia", "Times New Roman", "Verdana", "Courier New"];

export const ALL_FONTS = [...BUNDLED_FONTS.map((font) => font.family), ...SYSTEM_FONTS];

const facesFor = (family) => {
  const font = BUNDLED_FONTS.find((item) => item.family === family);

  if (!font) {
    return [];
  }

  return Object.entries(FILES)
    .filter(([path]) => path.includes(`/@fontsource/${font.id}/files/${font.id}-latin-`))
    .map(([path, url]) => {
      const [, weight, style] = path.match(/-latin-(\d+)-(normal|italic)\.woff2$/);
      return { family, url, weight, style };
    });
};

const loaded = new WeakMap();

/** Loads the given families into a FontFaceSet (document.fonts or self.fonts). */
export const loadFonts = async (families, fontSet) => {
  if (!fontSet || typeof FontFace === "undefined") {
    return;
  }

  if (!loaded.has(fontSet)) {
    loaded.set(fontSet, new Map());
  }

  const cache = loaded.get(fontSet);

  await Promise.all(
    [...new Set(families)].flatMap(facesFor).map((face) => {
      const key = `${face.family}-${face.weight}-${face.style}`;

      if (!cache.has(key)) {
        const fontFace = new FontFace(face.family, `url(${face.url})`, {
          weight: face.weight,
          style: face.style,
        });

        cache.set(
          key,
          fontFace
            .load()
            .then((ready) => fontSet.add(ready))
            .catch(() => cache.delete(key))
        );
      }

      return cache.get(key);
    })
  );
};

export const fontsInLayout = (objects) =>
  objects.filter((object) => object.type === "text" || object.type === "barcode").map((object) => object.fontFamily || "Arial");
