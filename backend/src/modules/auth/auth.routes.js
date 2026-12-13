import express from "express";

import {
  register,
  login,
  getMe,
  refresh,
  logout,
  googleLogin,
} from "./auth.controller.js";


import {
  protect,
} from "../../middleware/auth.middleware.js";


import {
  startDemo,
} from "../demo/demo.controller.js";

const router = express.Router();

router.post(
  "/demo",
  startDemo
);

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