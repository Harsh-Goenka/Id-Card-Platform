import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { OAuth2Client } from "google-auth-library";
import { User }
from "./auth.model.js";
import { Project }
from "../projects/project.model.js";

import {
  clearTemporaryUploads,
} from "../../services/storage.service.js";
import AppError
from "../../utils/AppError.js";

import {
  generateAccessToken,
  generateRefreshToken,
} from "../../utils/jwt.js";

export const registerUser = async (
  userData
) => {

  const existingUser =
    await User.findOne({
      email: userData.email,
    });

  if (existingUser) {

    throw new AppError(
      "Email already exists",
      409
    );

  }

  const hashedPassword =
    await bcrypt.hash(
      userData.password,
      12
    );

  const user =
    await User.create({
      name: userData.name,

      email: userData.email,

      password:
        hashedPassword,
    });

  return {
    id: user._id,

    name: user.name,

    email: user.email,

    role: user.role,
  };
};

export const loginUser = async (
  loginData
) => {

  const user =
    await User.findOne({
      email: loginData.email,
    });

  if (!user) {

    throw new AppError(
      "Invalid email or password",
      401
    );

  }

  if (!user.password) {

    throw new AppError(
      "This account uses Google sign-in. Continue with Google instead.",
      401
    );

  }

  const isPasswordCorrect =
    await bcrypt.compare(
      loginData.password,
      user.password
    );

  if (!isPasswordCorrect) {

    throw new AppError(
      "Invalid email or password",
      401
    );

  }

  return issueSession(user);

};

const issueSession = async (user) => {

  const accessToken =
    generateAccessToken(user);

  const refreshToken =
    generateRefreshToken(user);

  user.refreshToken =
    refreshToken;

  await user.save();

  return {
    user: {
      id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
      avatar: user.avatar,
    },

    accessToken,

    refreshToken,
  };

};

const googleClient =
  new OAuth2Client();

/**
 * Signs in (or signs up) with a Google ID token from Google Identity
 * Services. Links to an existing account with the same verified email.
 */
export const loginWithGoogle =
  async (credential) => {

    const clientId =
      process.env.GOOGLE_CLIENT_ID;

    if (!clientId) {

      throw new AppError(
        "Google sign-in is not configured",
        503
      );

    }

    if (!credential) {

      throw new AppError(
        "Google credential missing",
        400
      );

    }

    let payload;

    try {

      const ticket =
        await googleClient.verifyIdToken({
          idToken: credential,
          audience: clientId,
        });

      payload =
        ticket.getPayload();

    } catch {

      throw new AppError(
        "Google sign-in failed. Please try again.",
        401
      );

    }

    if (
      !payload?.email ||
      !payload.email_verified
    ) {

      throw new AppError(
        "Your Google account email is not verified",
        401
      );

    }

    const email =
      payload.email.toLowerCase();

    let user =
      await User.findOne({
        $or: [
          { googleId: payload.sub },
          { email },
        ],
      });

    if (user) {

      if (!user.googleId) {
        user.googleId = payload.sub;
      }

      if (!user.avatar && payload.picture) {
        user.avatar = payload.picture;
      }

    } else {

      user =
        new User({
          name:
            payload.name ||
            email.split("@")[0],
          email,
          googleId: payload.sub,
          avatar:
            payload.picture || "",
        });

    }

    return issueSession(user);

  };



export const refreshAccessToken =
  async (refreshToken) => {

    if (!refreshToken) {

      throw new AppError(
        "Refresh token missing",
        401
      );

    }

    let decoded;

    try {

      decoded = jwt.verify(
        refreshToken,
        process.env
          .JWT_REFRESH_SECRET
      );

    } catch {

      throw new AppError(
        "Invalid refresh token",
        401
      );

    }

    const user =
      await User.findById(
        decoded.id
      );

    if (!user) {

      throw new AppError(
        "User not found",
        401
      );

    }

    if (
      user.refreshToken !==
      refreshToken
    ) {

      throw new AppError(
        "Refresh token mismatch",
        401
      );

    }

    const accessToken =
      generateAccessToken(user);

    return accessToken;

  };


export const logoutUser =
async (userId) => {

  // Sample projects use bundled files, not the user's uploads, so they
  // keep their data and stay ready to generate.
  const projects =
    await Project.find({
      owner: userId,
      isSample: { $ne: true },
    });

  for (const project of projects) {

    try {

      await clearTemporaryUploads(
        project.storage.folderName
      );

      project.excel.uploaded = false;

      project.photos.uploaded = false;

      project.photos.count = 0;

      project.photos.indexFile = "";

      await project.save();

    }

    catch (error) {

      console.error(

        `Cleanup failed for project ${project._id}`,

        error

      );

    }

  }

  await User.findByIdAndUpdate(

    userId,

    {

      refreshToken: null,

    }

  );

};