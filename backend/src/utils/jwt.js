import jwt from "jsonwebtoken";
import env from "../config/env.js";
export const generateAccessToken =
  (user) => {

    return jwt.sign(
      {
        id: user._id,
        role: user.role,
      },

      env.JWT_ACCESS_SECRET,

      {
        expiresIn: "15m",
        algorithm: "HS256",
      }
    );

  };

export const generateRefreshToken =
  (user) => {

    return jwt.sign(
      {
        id: user._id,
      },

      env.JWT_REFRESH_SECRET,

      {
        expiresIn: "7d",
        algorithm: "HS256",
      }
    );

  };