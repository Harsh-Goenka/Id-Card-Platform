import { z } from "zod";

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

    width: z
      .number()
      .positive("Width must be greater than 0")
      .max(1000, "Width is too large"),

    height: z
      .number()
      .positive("Height must be greater than 0")
      .max(1000, "Height is too large"),

    dpi: z
      .number()
      .int()
      .min(72)
      .max(1200)
      .default(300),

    unit: z
      .enum(["mm", "inch"])
      .default("mm"),

  }),

});
// Card layouts sent by the editor. Coordinates are card pixels.
const coordinate = z.number().finite().min(-20000).max(20000);
const size = z.number().finite().min(1).max(20000);

const layoutObjectSchema = z.object({
  id: z.string().min(1).max(64),
  type: z.enum(["text", "image"]),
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
  color: z.string().regex(/^#[0-9a-fA-F]{3,8}$/, "Invalid colour").optional().default("#000000"),
  textAlign: z.enum(["left", "center", "right"]).optional().default("left"),
  textMode: z.enum(["normal", "fit", "wrap"]).optional().default("normal"),
  fitMode: z.enum(["cover", "contain", "stretch"]).optional().default("cover"),
});

export const layoutSchema = z.object({
  objects: z.array(layoutObjectSchema).max(300, "A card can have at most 300 boxes"),
});
