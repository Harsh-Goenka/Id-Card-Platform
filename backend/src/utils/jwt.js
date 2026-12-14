import crypto from "crypto";
import jwt from "jsonwebtoken";
import env from "../config/env.js";
// A separate key, so one of these can never pass as a sign-in token.
const WATCH_SECRET = `${env.JWT_ACCESS_SECRET}:watch`;

/**
 * Lets the page that asked for an emailed link find out when it was used,
 * even on another device. It only answers "done or not", never signs in.
 */
export const generateWatchToken = (email, purpose) =>
  jwt.sign({ email, purpose }, WATCH_SECRET, {
    expiresIn: "24h",
    algorithm: "HS256",
  });

export const readWatchToken = (token) =>
  jwt.verify(token, WATCH_SECRET, { algorithms: ["HS256"] });

// `sid` ties both tokens to one signed-in device.
export const generateAccessToken =
  (user, sid) => {

    return jwt.sign(
      {
        id: user._id,
        role: user.role,
        sid,
      },

      env.JWT_ACCESS_SECRET,

      {
        expiresIn: "15m",
        algorithm: "HS256",
      }
    );

  };

export const generateRefreshToken =
  (user, sid) => {

    return jwt.sign(
      {
        id: user._id,
        sid,
      },

      env.JWT_REFRESH_SECRET,

      {
        expiresIn: "7d",
        // Makes every token different, even within the same second.
        jwtid: crypto.randomUUID(),
        algorithm: "HS256",
      }
    );

  };