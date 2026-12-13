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

    refreshToken: {
      type: String,
      default: null,
    },

    // Temporary guest accounts created by "Try live demo".
    isDemo: {
      type: Boolean,
      default: false,
      index: true,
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