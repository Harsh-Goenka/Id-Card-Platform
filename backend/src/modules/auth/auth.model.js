import mongoose from "mongoose";

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },

    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },

    // Not set for accounts created with Google sign-in.
    password: {
      type: String,
      default: null,
    },

    googleId: {
      type: String,
      default: null,
      index: {
        unique: true,
        partialFilterExpression: { googleId: { $type: "string" } },
      },
    },

    avatar: {
      type: String,
      default: "",
    },

    role: {
      type: String,
      enum: [
        "admin",
        "designer",
        "operator",
        "viewer",
      ],
      default: "admin",
    },

    isVerified: {
      type: Boolean,
      default: true,
    },

    // SHA-256 hashes of active refresh tokens, one per signed-in device.
    refreshTokens: {
      type: [String],
      default: [],
      select: false,
    },

    // Access tokens issued before this moment are refused.
    tokensValidAfter: {
      type: Date,
      default: null,
    },

    // Set once the account has been given its sample project.
    sampleProvisioned: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

export const User = mongoose.model(
  "User",
  userSchema
);