import mongoose from "mongoose";

// What is kept about an emailed link. The link itself is never stored.
const emailLink = {
  type: new mongoose.Schema(
    { hash: String, sentAt: Date, expiresAt: Date },
    { _id: false }
  ),
  select: false,
};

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

    // When the owner proved the address is theirs: by a link or by Google.
    emailVerifiedAt: {
      type: Date,
      default: null,
    },

    emailVerification: emailLink,

    passwordReset: emailLink,

    // When a reset link was last used.
    passwordResetAt: {
      type: Date,
      default: null,
    },

    // One entry per signed-in device. `current` and `previous` are SHA-256
    // hashes of its newest refresh token and the one before it.
    sessions: {
      type: [
        {
          _id: false,
          id: String,
          current: String,
          previous: String,
          rotatedAt: Date,
        },
      ],
      default: [],
      select: false,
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