import express from "express";

import {

  create,

  getAll,

  getOne,

  remove,

  updateLayout,

  openSample,
  updateSettings,

  updateAssets,

} from "./project.controller.js";

import {

  protect,

} from "../../middleware/auth.middleware.js";

const router =
  express.Router();


router

  .route("/")

  .post(

    protect,

    create

  )

  .get(

    protect,

    getAll

  );

router.post("/sample", protect, openSample);

router.patch("/:id/assets", protect, updateAssets);
router.patch("/:id/settings", protect, updateSettings);

router.get(
  "/:id",

  protect,

  getOne

);

router.put(

  "/:id/layout",

  protect,

  updateLayout

);

router.delete(

  "/:id",

  protect,

  remove

);

export default router;