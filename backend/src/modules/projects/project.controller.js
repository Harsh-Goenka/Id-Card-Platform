import asyncHandler from "../../utils/asyncHandler.js";
import ApiResponse from "../../utils/apiResponse.js";

import { createProjectSchema, layoutSchema, settingsSchema } from "./project.validation.js";
import { getOrCreateSampleProject } from "../demo/demo.service.js";

import {
  createProject,
  getProjects,
  findProjectForUser,
  deleteProject,
  saveLayout,
  saveAssetInfo,
  saveSettings,
} from "./project.service.js";

export const create =
  asyncHandler(async (req, res) => {

    const validatedData =
      createProjectSchema.parse(
        req.body
      );

    const project =
      await createProject(
        req.user._id,
        validatedData
      );

    return res
      .status(201)
      .json(
        new ApiResponse(
          "Project created successfully",
          project
        )
      );

  });

export const getAll =
  asyncHandler(async (req, res) => {


    const projects =
      await getProjects(
        req.user._id
      );

    return res
      .status(200)
      .json(
        new ApiResponse(
          "Projects fetched successfully",
          projects
        )
      );

  });

export const getOne =
  asyncHandler(async (req, res) => {

    const project =
      await findProjectForUser(

        req.user._id,

        req.params.id

      );

    return res
      .status(200)
      .json(

        new ApiResponse(

          "Project fetched successfully",

          project

        )

      );

  });

export const updateLayout =
  asyncHandler(async (req, res) => {

    const layout =
      await saveLayout(

        req.user._id,

        req.params.id,

        layoutSchema.parse(req.body).objects

      );

    return res
      .status(200)
      .json(

        new ApiResponse(

          "Layout saved successfully",

          layout

        )

      );

  });

export const remove =
  asyncHandler(async (req, res) => {

    await deleteProject(

      req.user._id,

      req.params.id

    );

    return res
      .status(200)
      .json(

        new ApiResponse(

          "Project deleted successfully"

        )

      );

  });

export const openSample = asyncHandler(async (req, res) => {
  const project = await getOrCreateSampleProject(req.user._id);

  return res
    .status(200)
    .json(new ApiResponse("Sample project ready", project));
});

export const updateAssets = asyncHandler(async (req, res) => {
  const project = await saveAssetInfo(req.user._id, req.params.id, req.body);

  return res
    .status(200)
    .json(new ApiResponse("Project files updated", project));
});

export const updateSettings = asyncHandler(async (req, res) => {
  const project = await saveSettings(req.user._id, req.params.id, settingsSchema.parse(req.body));

  return res
    .status(200)
    .json(new ApiResponse("Project settings saved", { card: project.card, print: project.print }));
});
