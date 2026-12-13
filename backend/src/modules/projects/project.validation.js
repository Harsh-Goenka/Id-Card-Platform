import { z } from "zod";

const sidesSchema = z.enum(["single", "double"]);

export const createProjectSchema = z.object({
  name: z
    .string()
    .trim()
    .min(3, "Project name must be at least 3 characters")
    .max(100, "Project name cannot exceed 100 characters"),

  description: z
    .string()
    .trim()
    .max(500, "Description cannot exceed 500 characters")
    .optional()
    .default(""),

  card: z.object({
    width: z.number().positive("Width must be greater than 0").max(1000, "Width is too large"),
    height: z.number().positive("Height must be greater than 0").max(1000, "Height is too large"),
    dpi: z.number().int().min(72).max(1200).default(300),
    unit: z.enum(["mm", "inch"]).default("mm"),
    sides: sidesSchema.optional().default("single"),
  }),
});

// Card layouts sent by the editor. Coordinates are card pixels.
const coordinate = z.number().finite().min(-20000).max(20000);
const size = z.number().finite().min(1).max(20000);
const effect = z.number().finite().min(0).max(2000);
const offset = z.number().finite().min(-2000).max(2000);
const colour = z.string().regex(/^#[0-9a-fA-F]{3,8}$/, "Invalid colour");

const layoutObjectSchema = z.object({
  id: z.string().min(1).max(64),
  type: z.enum(["text", "image", "barcode"]),
  side: z.enum(["front", "back"]).optional().default("front"),
  x: coordinate,
  y: coordinate,
  width: size,
  height: size,
  rotation: z.number().finite().min(-360).max(360).optional().default(0),
  binding: z.string().max(200).optional().default(""),
  staticText: z.string().max(2000).optional().default(""),
  fontFamily: z.string().max(60).regex(/^[\w .-]+$/, "Invalid font name").optional().default("Inter"),
  fontSize: z.number().finite().min(1).max(2000).optional().default(22),
  bold: z.boolean().optional().default(false),
  italic: z.boolean().optional().default(false),
  underline: z.boolean().optional().default(false),
  color: colour.optional().default("#000000"),
  textAlign: z.enum(["left", "center", "right"]).optional().default("left"),
  textMode: z.enum(["normal", "fit", "wrap"]).optional().default("normal"),

  // Text effects
  strokeWidth: effect.optional().default(0),
  strokeColor: colour.optional().default("#FFFFFF"),
  shadow: z.boolean().optional().default(false),
  shadowColor: colour.optional().default("#000000"),
  shadowOpacity: z.number().finite().min(0).max(1).optional().default(0.5),
  shadowBlur: effect.optional().default(4),
  shadowOffsetX: offset.optional().default(2),
  shadowOffsetY: offset.optional().default(2),
  glow: z.boolean().optional().default(false),
  glowColor: colour.optional().default("#FFFFFF"),
  glowSize: effect.optional().default(8),
  reflection: z.boolean().optional().default(false),
  reflectionOpacity: z.number().finite().min(0).max(1).optional().default(0.35),
  reflectionGap: effect.optional().default(0),

  // Photo frame
  fitMode: z.enum(["cover", "contain", "stretch"]).optional().default("cover"),
  borderWidth: effect.optional().default(0),
  borderColor: colour.optional().default("#FFFFFF"),
  cornerRadius: effect.optional().default(0),
  // Which corners are rounded: top-left, top-right, bottom-right, bottom-left.
  roundCorners: z.array(z.boolean()).length(4).optional(),
  shape: z
    .enum(["rect", "ellipse", "hexagon", "pentagon", "octagon", "diamond", "triangle", "star", "shield"])
    .optional()
    .default("rect"),
  // Up to two more borders inside the first one.
  extraBorders: z
    .array(z.object({ width: effect, color: colour }))
    .max(2)
    .optional(),

  // Barcodes
  format: z
    .enum(["qrcode", "code128", "code39", "datamatrix", "pdf417", "ean13", "upca"])
    .optional()
    .default("qrcode"),
  errorLevel: z.enum(["L", "M", "Q", "H"]).optional().default("M"),
  showText: z.boolean().optional().default(true),
  backgroundColor: z.union([colour, z.literal("")]).optional().default("#FFFFFF"),
});

export const layoutSchema = z.object({
  objects: z.array(layoutObjectSchema).max(300, "A card can have at most 300 boxes"),
});

const lengthMm = z.number().finite().min(0).max(1000);

export const printSchema = z.object({
  pageSize: z.enum(["A4", "A3", "A5", "Letter", "Legal", "custom"]).default("A4"),
  customWidth: z.number().finite().min(20).max(2000).default(210),
  customHeight: z.number().finite().min(20).max(2000).default(297),
  orientation: z.enum(["portrait", "landscape"]).default("portrait"),
  margin: lengthMm.default(5),
  gap: lengthMm.optional(), // older single spacing, read as both below
  gapX: lengthMm.default(3), // between columns
  gapY: lengthMm.default(3), // between rows
  autoRotate: z.boolean().default(true),
  fit: z.enum(["auto", "custom"]).default("auto"),
  columns: z.number().int().min(0).max(100).default(0),
  rows: z.number().int().min(0).max(100).default(0),
  cutLines: z.boolean().default(true),
  backLayout: z.enum(["pair", "duplex"]).default("pair"),
});

export const settingsSchema = z
  .object({
    sides: sidesSchema.optional(),
    print: printSchema.optional(),
  })
  .refine((value) => value.sides || value.print, "Nothing to update");
