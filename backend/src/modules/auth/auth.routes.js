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
  updateMe,
  changePassword,
  logoutAll,
  deleteMe,
} from "./auth.controller.js";


import {
  protect,
} from "../../middleware/auth.middleware.js";


import { confirmLimiter } from "../../middleware/security.middleware.js";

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

router.patch("/me", protect, updateMe);
router.delete("/me", confirmLimiter, protect, deleteMe);
router.post("/change-password", confirmLimiter, protect, changePassword);
router.post("/logout-all", protect, logoutAll);

export default router;