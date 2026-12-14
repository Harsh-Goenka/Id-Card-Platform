import express from "express";

import {
  register,
  login,
  getMe,
  refresh,
  logout,
  googleLogin,
  resendVerificationEmail,
  verifyEmail,
  forgotPassword,
  resetPassword,
  linkStatus,
} from "./auth.controller.js";


import {
  protect,
} from "../../middleware/auth.middleware.js";


const router = express.Router();

router.post(
  "/register",
  register
);

router.post(
  "/login",
  login
);

router.post(
  "/google",
  googleLogin
);

router.post(
  "/resend-verification",
  resendVerificationEmail
);

router.post(
  "/verify-email",
  verifyEmail
);

router.post(
  "/link-status",
  linkStatus
);

router.post(
  "/forgot-password",
  forgotPassword
);

router.post(
  "/reset-password",
  resetPassword
);

router.get(
  "/me",
  protect,
  getMe
);

router.post(
  "/refresh",
  refresh
);

router.post(
  "/logout",
  protect,
  logout
);

export default router;