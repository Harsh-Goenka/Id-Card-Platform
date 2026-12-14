import bcrypt from "bcryptjs";
import crypto from "crypto";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import { OAuth2Client } from "google-auth-library";
import env from "../../config/env.js";
import AppError from "../../utils/AppError.js";
import {
  sendPasswordChangedEmail,
  sendPasswordResetEmail,
  sendVerificationEmail,
} from "../../utils/email.js";
import {
  generateAccessToken,
  generateRefreshToken,
  generateWatchToken,
  readWatchToken,
} from "../../utils/jwt.js";
import { Project } from "../projects/project.model.js";
import { User } from "./auth.model.js";

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;

const MAX_SESSIONS = 10;
const VERIFY_LINK_LIFE = 24 * HOUR;
const RESET_LINK_LIFE = HOUR;
// Asking again within a minute doesn't send a second email.
const EMAIL_COOLDOWN = MINUTE;
// Two tabs can refresh with the same token at the same moment. For this long,
// the token that was just replaced is treated as that, not as a stolen one.
const ROTATION_GRACE = MINUTE;

// bcrypt hash of a random string, used to equalise login timing.
const DUMMY_HASH = "$2b$12$zj/CNR0fVU30aekXbYKsROXwldUt2NZwgzaQQJ7ozA/GxDRSls6Ye";

// Tokens are long and random, so a fast hash is enough. Only hashes are stored.
const hashToken = (token) => crypto.createHash("sha256").update(token).digest("hex");

const hashPassword = (password) => bcrypt.hash(password, 12);

const publicUser = (user) => ({
  id: user._id,
  name: user.name,
  email: user.email,
  role: user.role,
  avatar: user.avatar,
  // Accounts made with Google have none until they set one.
  hasPassword: Boolean(user.password),
});

/* ------------------------------ Email links ------------------------------ */

/** A random single-use token, and the part of it that is safe to store. */
const createLink = (life) => {
  const token = crypto.randomBytes(32).toString("base64url");
  const now = Date.now();

  return {
    token,
    stored: { hash: hashToken(token), sentAt: new Date(now), expiresAt: new Date(now + life) },
  };
};

const sentRecently = (link) => link?.sentAt && Date.now() - link.sentAt.getTime() < EMAIL_COOLDOWN;

// `trusted` lets our own operators through Mongoose's sanitizeFilter.
const validLink = (field, token) => ({
  [`${field}.hash`]: hashToken(token),
  [`${field}.expiresAt`]: mongoose.trusted({ $gt: new Date() }),
});

/* -------------------------------- Sign-up -------------------------------- */

/**
 * Says openly when an address already has an account: a clear answer is worth
 * more here than hiding it, and the email limits stop bulk checking.
 */
export const registerUser = async ({ name, email, password }) => {
  const existing = await User.findOne({ email });

  if (existing?.emailVerifiedAt || existing?.googleId) {
    throw new AppError("This email already has an account.", 409, "EMAIL_TAKEN");
  }

  // Nobody has proved they own this address yet, so the newest sign-up wins
  // and every earlier link stops working.
  const { token, stored } = createLink(VERIFY_LINK_LIFE);
  const user = existing || new User({ email });
  user.set({ name, password: await hashPassword(password), emailVerification: stored, sessions: [] });
  await user.save();

  try {
    await sendVerificationEmail(email, token);
  } catch (error) {
    console.error("Sign-up email failed:", error.message);
    throw new AppError("We couldn't send the email. Please try again in a few minutes.", 503);
  }
};

/** Runs after the reply is sent, so timing doesn't reveal who has an account. */
export const resendVerification = async (email) => {
  const user = await User.findOne({ email }).select("+emailVerification");

  if (!user || user.emailVerifiedAt || !user.password || sentRecently(user.emailVerification)) {
    return;
  }

  const { token, stored } = createLink(VERIFY_LINK_LIFE);
  await User.updateOne({ _id: user._id }, { $set: { emailVerification: stored } });
  await sendVerificationEmail(email, token);
};

/** Returns the address, so the log-in form can be filled in. */
export const verifyEmail = async (token) => {
  const user = await User.findOneAndUpdate(validLink("emailVerification", token), {
    $set: { emailVerifiedAt: new Date() },
    $unset: { emailVerification: 1 },
  });

  if (!user) {
    throw new AppError("This link has expired or was already used. Log in to get a new one.", 400);
  }

  return user.email;
};

/**
 * Whether an emailed link was used since the page started waiting. Anything
 * earlier doesn't count, so this can't show that an account already existed.
 */
export const isLinkUsed = async (watch) => {
  let token;

  try {
    token = readWatchToken(watch);
  } catch {
    throw new AppError("This page has waited too long. Please log in.", 400);
  }

  const user = await User.findOne({ email: token.email });
  const usedAt = token.purpose === "reset" ? user?.passwordResetAt : user?.emailVerifiedAt;

  return Boolean(usedAt) && usedAt.getTime() >= token.iat * 1000;
};

/* ----------------------------- Password reset ---------------------------- */

/** Runs after the reply is sent, so timing doesn't reveal who has an account. */
export const requestPasswordReset = async (email) => {
  const user = await User.findOne({ email }).select("+passwordReset");

  if (!user || sentRecently(user.passwordReset)) {
    return;
  }

  const { token, stored } = createLink(RESET_LINK_LIFE);
  await User.updateOne({ _id: user._id }, { $set: { passwordReset: stored } });
  await sendPasswordResetEmail(email, token);
};

/** Sets a new password, signs the account out everywhere and returns its email. */
export const resetPassword = async ({ token, password }) => {
  const owner = await User.findOne(validLink("passwordReset", token));

  // Checked before the link is used up, so they can pick another password.
  if (owner?.password && (await bcrypt.compare(password, owner.password))) {
    throw new AppError("That's your current password. Choose a different one, or log in with it.", 400);
  }

  const user = await User.findOneAndUpdate(validLink("passwordReset", token), {
    $set: {
      password: await hashPassword(password),
      // The link arrived in their inbox, which proves the address too.
      emailVerifiedAt: new Date(),
      passwordResetAt: new Date(),
      sessions: [],
    },
    $unset: { passwordReset: 1, emailVerification: 1 },
  });

  if (!user) {
    throw new AppError("This link has expired or was already used. Ask for a new one.", 400);
  }

  // Tells the owner, in case it wasn't them. The change stands if this fails.
  sendPasswordChangedEmail(user.email).catch((error) =>
    console.error("Password change email failed:", error.message)
  );

  return user.email;
};

/* -------------------------------- Sessions ------------------------------- */

/** Starts a session on this device. The oldest of more than ten is dropped. */
const startSession = async (user) => {
  const id = crypto.randomUUID();
  const refreshToken = generateRefreshToken(user, id);

  await User.updateOne(
    { _id: user._id },
    {
      $push: {
        sessions: {
          $each: [{ id, current: hashToken(refreshToken), previous: null, rotatedAt: new Date() }],
          $slice: -MAX_SESSIONS,
        },
      },
    }
  );

  return { user: publicUser(user), accessToken: generateAccessToken(user, id), refreshToken };
};

const endSession = (userId, sessionId) =>
  User.updateOne({ _id: userId }, { $pull: { sessions: { id: sessionId } } });

export const loginUser = async ({ email, password }) => {
  const user = await User.findOne({ email });
  // Compare even without a stored password, so timing reveals nothing.
  const matches = await bcrypt.compare(password, user?.password || DUMMY_HASH);

  if (!user?.password || !matches) {
    throw new AppError("Email or password is incorrect. If you signed up with Google, use that button.", 401);
  }

  if (!user.emailVerifiedAt) {
    throw new AppError("Confirm your email first. The link is in your inbox.", 403, "EMAIL_NOT_VERIFIED", {
      watch: generateWatchToken(email, "verify"),
    });
  }

  return startSession(user);
};

/**
 * Trades a refresh token for a new pair. Each token works once: if an old one
 * comes back, two people hold it, so the session ends for both.
 */
export const refreshSession = async (refreshToken) => {
  if (!refreshToken) {
    throw new AppError("Refresh token missing", 401);
  }

  const { id: userId, sid } = jwt.verify(refreshToken, env.JWT_REFRESH_SECRET, { algorithms: ["HS256"] });
  const user = sid && (await User.findOne({ _id: userId, "sessions.id": sid }).select("+sessions"));

  if (!user) {
    throw new AppError("Session ended. Please sign in again.", 401);
  }

  const session = user.sessions.find((item) => item.id === sid);
  const presented = hashToken(refreshToken);
  const accessToken = generateAccessToken(user, sid);

  if (presented === session.current) {
    const next = generateRefreshToken(user, sid);
    // Only one request can win this update, even if two arrive together.
    const { modifiedCount } = await User.updateOne(
      { _id: userId, sessions: mongoose.trusted({ $elemMatch: { id: sid, current: presented } }) },
      {
        $set: {
          "sessions.$[device].current": hashToken(next),
          "sessions.$[device].previous": presented,
          "sessions.$[device].rotatedAt": new Date(),
        },
      },
      { arrayFilters: [{ "device.id": sid }] }
    );

    return modifiedCount === 1 ? { accessToken, refreshToken: next } : { accessToken };
  }

  // The winning tab already stored the new cookie, which all tabs share.
  if (presented === session.previous && Date.now() - session.rotatedAt.getTime() < ROTATION_GRACE) {
    return { accessToken };
  }

  await endSession(userId, sid);
  console.warn(`Old refresh token reused: ended a session of user ${userId}`);
  throw new AppError("Session ended for your safety. Please sign in again.", 401);
};

/** Ends this device's session only. Its access token stops working too. */
export const logoutUser = (userId, sessionId) => endSession(userId, sessionId);

/* -------------------------------- Account -------------------------------- */

export const getAccount = async (userId) => publicUser(await User.findOne({ _id: userId }));

export const renameUser = async (userId, name) => {
  await User.updateOne({ _id: userId }, { $set: { name } });
  return getAccount(userId);
};

// 400 and not 401, which would tell the website that the session is over.
const requirePassword = async (user, password) => {
  if (!(await bcrypt.compare(password, user.password))) {
    throw new AppError("That isn't your current password. Please try again.", 400);
  }
};

/** Changes the password and signs out every device except this one. */
export const changePassword = async (userId, sessionId, { currentPassword, password }) => {
  const user = await User.findOne({ _id: userId }).select("+sessions");

  if (!user.password) {
    throw new AppError("This account has no password yet. Ask for a link to set one.", 400);
  }

  await requirePassword(user, currentPassword);

  if (currentPassword === password) {
    throw new AppError("That's your current password. Choose a different one.", 400);
  }

  await User.updateOne(
    { _id: userId },
    {
      $set: {
        password: await hashPassword(password),
        sessions: user.sessions.filter((session) => session.id === sessionId),
      },
      $unset: { passwordReset: 1 },
    }
  );

  sendPasswordChangedEmail(user.email).catch((error) =>
    console.error("Password change email failed:", error.message)
  );
};

export const logoutEverywhere = (userId) =>
  User.updateOne({ _id: userId }, { $set: { sessions: [] } });

/**
 * Deletes the account and all its projects. Asks for the password, or for the
 * email address when the account only uses Google.
 */
export const deleteAccount = async (userId, confirmation) => {
  const user = await User.findOne({ _id: userId });

  if (user.password) {
    await requirePassword(user, confirmation);
  } else if (confirmation.trim().toLowerCase() !== user.email) {
    throw new AppError("That isn't the email address of this account.", 400);
  }

  // Projects first: if this stops halfway, the owner can still log in and retry.
  await Project.deleteMany({ owner: user._id });
  await User.deleteOne({ _id: user._id });
};

/* --------------------------------- Google -------------------------------- */

const googleClient = new OAuth2Client();

/**
 * Signs in (or signs up) with a Google ID token from Google Identity
 * Services. Links to an existing account with the same verified email.
 */
export const loginWithGoogle = async (credential) => {
  const clientId = process.env.GOOGLE_CLIENT_ID;

  if (!clientId) {
    throw new AppError("Google sign-in is not configured", 503);
  }

  if (!credential) {
    throw new AppError("Google credential missing", 400);
  }

  let payload;

  try {
    const ticket = await googleClient.verifyIdToken({ idToken: credential, audience: clientId });
    payload = ticket.getPayload();
  } catch {
    throw new AppError("Google sign-in failed. Please try again.", 401);
  }

  if (!payload?.email || !payload.email_verified) {
    throw new AppError("Your Google account email is not verified", 401);
  }

  const email = payload.email.toLowerCase();
  let user = await User.findOne({ $or: [{ googleId: payload.sub }, { email }] });

  if (user) {
    // Nobody proved they own this address when the password was set. Google
    // just has, so drop that password and end every session opened with it.
    if (user.password && !user.emailVerifiedAt) {
      user.password = null;
      user.sessions = [];
    }

    user.googleId ||= payload.sub;
    user.avatar ||= payload.picture || "";
  } else {
    user = new User({
      name: payload.name || email.split("@")[0],
      email,
      googleId: payload.sub,
      avatar: payload.picture || "",
    });
  }

  if (!user.emailVerifiedAt) {
    user.emailVerifiedAt = new Date();
    user.emailVerification = undefined;
  }

  await user.save();

  return startSession(user);
};
