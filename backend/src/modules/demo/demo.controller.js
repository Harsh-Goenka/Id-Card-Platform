import asyncHandler from "../../utils/asyncHandler.js";
import ApiResponse from "../../utils/apiResponse.js";
import { refreshCookieOptions } from "../../utils/cookies.js";
import {
  createDemoSession,
  findOrCreateSampleProject,
} from "./demo.service.js";

// POST /api/auth/demo – public: guest account + sample project
export const startDemo = asyncHandler(async (req, res) => {
  const result = await createDemoSession();

  res.cookie("refreshToken", result.refreshToken, refreshCookieOptions);

  return res.status(201).json(
    new ApiResponse("Demo session started", {
      user: result.user,
      accessToken: result.accessToken,
      projectId: result.projectId,
    })
  );
});

// POST /api/projects/sample – opens the account's sample project,
// creating it the first time
export const addSampleProject = asyncHandler(async (req, res) => {
  const project = await findOrCreateSampleProject(req.user._id);

  return res
    .status(201)
    .json(new ApiResponse("Sample project created", project));
});
