import {
  registerSchema,
  loginSchema,
  emailSchema,
  watchSchema,
  verifyEmailSchema,
  resetPasswordSchema,
  renameSchema,
  changePasswordSchema,
  deleteAccountSchema,
} from "./auth.validation.js";

import {
  registerUser,
  loginUser,
  refreshSession,
  logoutUser,
  resendVerification,
  verifyEmail as confirmEmail,
  isLinkUsed,
  requestPasswordReset,
  resetPassword as setNewPassword,
  loginWithGoogle,
  getAccount,
  renameUser,
  changePassword as replacePassword,
  logoutEverywhere,
  deleteAccount,
} from "./auth.service.js";

import asyncHandler from "../../utils/asyncHandler.js";
import { generateWatchToken } from "../../utils/jwt.js";
import ApiResponse from "../../utils/apiResponse.js";
import {
  refreshCookieOptions,
} from "../../utils/cookies.js";

export const register =
  asyncHandler(async (req, res) => {

    const validatedData =
      registerSchema.parse(req.body);

    await registerUser(validatedData);

    return res
      .status(202)
      .json(
        new ApiResponse(
          "Check your inbox to finish signing up",
          { watch: generateWatchToken(validatedData.email, "verify") }
        )
      );

  });

export const login =
  asyncHandler(async (req, res) => {

    const validatedData =
      loginSchema.parse(req.body);

    const result =
      await loginUser(validatedData);

    res.cookie(
      "refreshToken",
      result.refreshToken,
      refreshCookieOptions
    );

    return res
      .status(200)
      .json(
        new ApiResponse(
          "Login successful",
          {
            user: result.user,
            accessToken:
              result.accessToken,
          }
        )
      );

  });

export const getMe =
  asyncHandler(async (req, res) => {

    return res
      .status(200)
      .json(
        new ApiResponse(
          "User fetched successfully",
          await getAccount(req.user._id)
        )
      );

  });

export const refresh =
  asyncHandler(async (req, res) => {

    const refreshToken =
      req.cookies.refreshToken;

    const result =
      await refreshSession(
        refreshToken
      );

    // Missing when another tab has just replaced the cookie.
    if (result.refreshToken) {
      res.cookie(
        "refreshToken",
        result.refreshToken,
        refreshCookieOptions
      );
    }

    return res
      .status(200)
      .json(
        new ApiResponse(
          "Access token refreshed successfully",
          {
            accessToken:
              result.accessToken,
          }
        )
      );

  });

export const logout =
  asyncHandler(async (req, res) => {

    await logoutUser(
      req.user._id,
      req.sessionId
    );

res.clearCookie(
  "refreshToken",
  refreshCookieOptions
);
    return res
      .status(200)
      .json(
        new ApiResponse(
          "Logout successful"
        )
      );

  });

export const updateMe = asyncHandler(async (req, res) => {
  const { name } = renameSchema.parse(req.body);
  res.json(new ApiResponse("Name saved", await renameUser(req.user._id, name)));
});

export const changePassword = asyncHandler(async (req, res) => {
  await replacePassword(req.user._id, req.sessionId, changePasswordSchema.parse(req.body));
  res.json(new ApiResponse("Password changed"));
});

export const logoutAll = asyncHandler(async (req, res) => {
  await logoutEverywhere(req.user._id);
  res.clearCookie("refreshToken", refreshCookieOptions);
  res.json(new ApiResponse("Logged out on every device"));
});

export const deleteMe = asyncHandler(async (req, res) => {
  await deleteAccount(req.user._id, deleteAccountSchema.parse(req.body).confirmation);
  res.clearCookie("refreshToken", refreshCookieOptions);
  res.json(new ApiResponse("Account deleted"));
});

export const googleLogin =
  asyncHandler(async (req, res) => {
    const result =
      await loginWithGoogle(
        req.body?.credential
      );

    res.cookie(
      "refreshToken",
      result.refreshToken,
      refreshCookieOptions
    );

    return res
      .status(200)
      .json(
        new ApiResponse(
          "Login successful",
          {
            user: result.user,
            accessToken:
              result.accessToken,
          }
        )
      );
  });

// Answers first and works afterwards: the reply is the same, and takes the
// same time, whether or not the address has an account.
const emailLater = (send, purpose, message) =>
  asyncHandler(async (req, res) => {
    const { email } = emailSchema.parse(req.body);

    res.status(202).json(new ApiResponse(message, {
      watch: generateWatchToken(email, purpose),
    }));

    send(email).catch((error) =>
      console.error(`[${req.requestId}] Email failed:`, error.message)
    );
  });

export const resendVerificationEmail = emailLater(
  resendVerification,
  "verify",
  "If that account still needs confirming, a new link is on its way"
);

export const forgotPassword = emailLater(
  requestPasswordReset,
  "reset",
  "If that address has an account, a reset link is on its way"
);

// Asked every few seconds by the page that says "check your inbox".
export const linkStatus =
  asyncHandler(async (req, res) => {
    const { watch } = watchSchema.parse(req.body);

    return res
      .status(200)
      .json(new ApiResponse("Link status", { used: await isLinkUsed(watch) }));
  });

export const verifyEmail =
  asyncHandler(async (req, res) => {
    const { token } = verifyEmailSchema.parse(req.body);

    const email = await confirmEmail(token);

    return res
      .status(200)
      .json(new ApiResponse("Email confirmed", { email }));
  });

export const resetPassword =
  asyncHandler(async (req, res) => {
    const email = await setNewPassword(resetPasswordSchema.parse(req.body));

    // This browser's old session has just ended with all the others.
    res.clearCookie("refreshToken", refreshCookieOptions);

    return res
      .status(200)
      .json(new ApiResponse("Password changed", { email }));
  });
