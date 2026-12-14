import crypto from "crypto";
import jwt from "jsonwebtoken";
import env from "../config/env.js";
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