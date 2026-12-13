import mongoose from "mongoose";

const objectSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    type: { type: String, enum: ["text", "image", "barcode"], required: true },
    side: { type: String, enum: ["front", "back"], default: "front" },
    x: { type: Number, required: true },
    y: { type: Number, required: true },
    width: { type: Number, required: true },
    height: { type: Number, required: true },
    rotation: { type: Number, default: 0 },
    binding: { type: String, default: "" },
    staticText: { type: String, default: "" },

    // Text
    fontFamily: { type: String, default: "Arial" },
    fontSize: { type: Number, default: 22 },
    bold: { type: Boolean, default: false },
    italic: { type: Boolean, default: false },
    underline: { type: Boolean, default: false },
    color: { type: String, default: "#000000" },
    textAlign: { type: String, enum: ["left", "center", "right"], default: "left" },
    textMode: { type: String, enum: ["normal", "fit", "wrap"], default: "normal" },
    strokeWidth: { type: Number, default: 0 },
    strokeColor: { type: String, default: "#FFFFFF" },
    shadow: { type: Boolean, default: false },
    shadowColor: { type: String, default: "#000000" },
    shadowOpacity: { type: Number, default: 0.5 },
    shadowBlur: { type: Number, default: 4 },
    shadowOffsetX: { type: Number, default: 2 },
    shadowOffsetY: { type: Number, default: 2 },
    glow: { type: Boolean, default: false },
    glowColor: { type: String, default: "#FFFFFF" },
    glowSize: { type: Number, default: 8 },
    reflection: { type: Boolean, default: false },
    reflectionOpacity: { type: Number, default: 0.35 },
    reflectionGap: { type: Number, default: 0 },

    // Photo
    fitMode: { type: String, default: "cover" },
    borderWidth: { type: Number, default: 0 },
    borderColor: { type: String, default: "#FFFFFF" },
    cornerRadius: { type: Number, default: 0 },
    roundCorners: { type: [Boolean], default: undefined },
    shape: { type: String, default: "rect" },
    extraBorders: {
      type: [{ _id: false, width: Number, color: String }],
      default: undefined,
    },

    // Barcode
    format: { type: String, default: "qrcode" },
    errorLevel: { type: String, default: "M" },
    showText: { type: Boolean, default: true },
    backgroundColor: { type: String, default: "#FFFFFF" },
  },
  { _id: false }
);

const projectSchema =
  new mongoose.Schema(

    {

      owner: {

        type:
          mongoose.Schema.Types.ObjectId,

        ref: "User",

        required: true,

        index: true,

      },

      name: {

        type: String,

        required: true,

        trim: true,

        maxlength: 100,

      },

      description: {

        type: String,

        default: "",

        trim: true,

      },

      isSample: {

        type: Boolean,

        default: false,

      },

      // Design version of a sample project (see demo.layout.js).
      sampleVersion: {

        type: Number,

        default: 1,

      },

      status: {

        type: String,

        enum: [

          "draft",

          "ready",

          "processing",

          "completed",

        ],

        default: "draft",

      },

      card: {

        width: {

          type: Number,

          required: true,

        },

        height: {

          type: Number,

          required: true,

        },

        dpi: {

          type: Number,

          default: 300,

        },

        unit: {

          type: String,

          enum: [

            "mm",

            "inch",

          ],

          default: "mm",

        },

        sides: {
          type: String,
          enum: ["single", "double"],
          default: "single",
        },

      },

      storage: {

        folderName: {

          type: String,

          required: true,

        },

      },

      excel: {

        uploaded: {

          type: Boolean,

          default: false,

        },

        originalName: {

          type: String,

          default: "",

        },

        headers: {

          type: [String],

          default: [],

        },

        rowCount: {
          type: Number,
          default: 0,
        },

      },
      photos: {
        uploaded: {
          type: Boolean,
          default: false,
        },
        count: {
          type: Number,
          default: 0,
        },
        indexFile: {
          type: String,
          default: "",
        },
      },

      template: {

        front: {

          uploaded: {

            type: Boolean,

            default: false,

          },

          originalName: {

            type: String,

            default: "",

          },

          fileName: {

            type: String,

            default: "",

          },

        },

        back: {

          uploaded: {

            type: Boolean,

            default: false,

          },

          originalName: {

            type: String,

            default: "",

          },

          fileName: {

            type: String,

            default: "",

          },

        },

      },

      layout: {

        objects: {

          type: [

            objectSchema,

          ],

          default: [],

        },

      },

      // Print sheet settings last used for this project (see printSchema).
      print: {
        type: mongoose.Schema.Types.Mixed,
        default: null,
      },

    },

    {

      timestamps: true,

    }

  );

projectSchema.index({

  owner: 1,

  createdAt: -1,

});

export const Project =
  mongoose.model(

    "Project",

    projectSchema

  );