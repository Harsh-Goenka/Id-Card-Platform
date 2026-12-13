import { Project } from "./project.model.js";
import mongoose from "mongoose";


import crypto from "crypto";
import AppError from "../../utils/AppError.js";

export const createProject =
  async (
    userId,
    projectData
  ) => {

    const folderName =
      crypto.randomUUID();

    try {

      const project =
        await Project.create({

          owner: userId,

          name:
            projectData.name,

          description:
            projectData.description,

          card:
            projectData.card,

          storage: {

            folderName,

          },

          layout: {

            objects: [],

          },

        });

      return project;

    } catch (error) {
      console.error("Project creation failed:", error);
      throw new AppError("Unable to create project", 500);
    }

};

export const getProjects =
  async (userId) => {

    return await Project.find({

      owner: userId,

    })

      .select(

        "-storage.folderName"

      )

      .sort({

        updatedAt: -1,

      });

};

export const deleteProject =
  async (
    userId,
    projectId
  ) => {

    if (

      !mongoose.Types.ObjectId.isValid(

        projectId

      )

    ) {

      throw new AppError(

        "Project not found",

        404

      );

    }

    const project =
      await Project.findOne({

        _id: projectId,

        owner: userId,

      });

    if (!project) {

      throw new AppError(

        "Project not found",

        404

      );

    }

    await project.deleteOne();

};

export const findProjectForUser =
  async (
    userId,
    projectId
  ) => {

    if (

      !mongoose.Types.ObjectId.isValid(

        projectId

      )

    ) {

      throw new AppError(

        "Project not found",

        404

      );

    }

    const project =
      await Project.findOne({

        _id: projectId,

        owner: userId,

      });

    if (!project) {

      throw new AppError(

        "Project not found",

        404

      );

    }

    return project;

};

export const saveLayout =
  async (

    userId,

    projectId,

    objects

  ) => {

    const project =
      await findProjectForUser(

        userId,

        projectId

      );

    project.layout.objects =
      objects;

    await project.save();

    return project.layout;

};

const clean = (value, max = 200) =>
  typeof value === "string" ? value.slice(0, max) : "";

/**
 * Records which files the user has loaded for a project. The files stay on
 * the user's device; only names, column headers and counts are stored, so
 * the editor can show field bindings on any device.
 */
export const saveAssetInfo = async (userId, projectId, info = {}) => {
  const project = await findProjectForUser(userId, projectId);

  if (info.excel) {
    const headers = Array.isArray(info.excel.headers)
      ? info.excel.headers.map((header) => clean(String(header))).slice(0, 200)
      : [];

    project.excel.uploaded = Boolean(info.excel.uploaded);
    project.excel.originalName = clean(info.excel.originalName);
    project.excel.headers = headers;
    project.excel.rowCount = Math.max(0, Number(info.excel.rowCount) || 0);
  }

  if (info.photos) {
    project.photos.uploaded = Boolean(info.photos.uploaded);
    project.photos.count = Math.max(0, Number(info.photos.count) || 0);
  }

  for (const side of ["front", "back"]) {
    const template = info.template?.[side];

    if (template) {
      project.template[side].uploaded = Boolean(template.uploaded);
      project.template[side].originalName = clean(template.originalName);
    }
  }

  await project.save();

  return project;
};

/** Saves project settings: one or two card sides, and print sheet settings. */
export const saveSettings = async (userId, projectId, settings) => {
  const project = await findProjectForUser(userId, projectId);

  if (settings.sides) {
    project.card.sides = settings.sides;
  }

  if (settings.print) {
    project.print = settings.print;
    project.markModified("print");
  }

  await project.save();

  return project;
};
