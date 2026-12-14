import jwt from "jsonwebtoken";
import { rateLimit, ipKeyGenerator } from "express-rate-limit";
import env from "../config/env.js";

const minutes = (count) => count * 60 * 1000;

const limitMessage = (message) => ({ success: false, message });

const ipKey = (req) => `ip:${ipKeyGenerator(req.ip)}`;

/**
 * Signed-in requests are counted per account, so a class or office sharing
 * one internet connection doesn't share one limit. Everything else is
 * counted per visitor IP.
 */
const accountOrIpKey = (req) => {
  const header = req.headers.authorization || "";

  if (header.startsWith("Bearer ")) {
    try {
      const { id } = jwt.verify(header.slice(7), env.JWT_ACCESS_SECRET, {
        algorithms: ["HS256"],
      });

      if (id) {
        return `user:${id}`;
      }
    } catch {
      // Expired or invalid: fall back to the IP.
    }
  }

  return ipKey(req);
};

const LINK_STATUS = "/auth/link-status";

/**
 * "Was the emailed link used yet?" is asked every few seconds, so it has its
 * own limit: a classroom waiting for emails must not use up the general one.
 */
export const linkStatusLimiter = rateLimit({
  windowMs: minutes(15),
  limit: 5000,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  keyGenerator: ipKey,
  message: limitMessage("Too many requests. Please wait a few minutes and try again."),
});

/** General API limit: per account when signed in, otherwise per IP. */
export const apiLimiter = rateLimit({
  windowMs: minutes(15),
  limit: 1000,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  keyGenerator: accountOrIpKey,
  skip: (req) => req.path === LINK_STATUS,
  message: limitMessage("Too many requests. Please wait a few minutes and try again."),
});

const ipAndEmailKey = (req) => {
  const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
  return `${ipKey(req)}:${email.slice(0, 254)}`;
};

/** Wrong passwords for one account from one IP: stops password guessing. */
const accountAuthLimiter = rateLimit({
  windowMs: minutes(15),
  limit: 10,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  keyGenerator: ipAndEmailKey,
  message: limitMessage("Too many attempts. Please wait 15 minutes and try again."),
});

/** Failed sign-ins from one IP across all accounts: stops mass guessing. */
const ipAuthLimiter = rateLimit({
  windowMs: minutes(15),
  limit: 100,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  keyGenerator: ipKey,
  message: limitMessage("Too many attempts from this network. Please wait 15 minutes and try again."),
});

/** Wrong passwords typed while signed in, counted per account. */
export const confirmLimiter = rateLimit({
  windowMs: minutes(15),
  limit: 10,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  keyGenerator: accountOrIpKey,
  message: limitMessage("Too many attempts. Please wait 15 minutes and try again."),
});

/** Sign-in and sign-up limits, applied together. */
export const authLimiter = [ipAuthLimiter, accountAuthLimiter];

/**
 * Anything that sends an email counts, successful or not, so nobody can fill
 * a stranger's inbox. The wider limit leaves room for a classroom signing up.
 */
export const emailLimiter = [
  rateLimit({
    windowMs: minutes(60),
    limit: 60,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    keyGenerator: ipKey,
    message: limitMessage("Too many emails requested from this network. Please try again in an hour."),
  }),
  rateLimit({
    windowMs: minutes(60),
    limit: 5,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    keyGenerator: ipAndEmailKey,
    message: limitMessage("Too many emails requested. Please check your inbox and spam folder, or try again in an hour."),
  }),
];

/**
 * Removes keys that MongoDB treats as operators ($gt, $where…) or paths
 * (a.b) from request bodies, so user input can never become a query.
 */
const clean = (value, depth = 0) => {
  if (depth > 20 || value === null || typeof value !== "object") {
    return value;
  }

  if (Array.isArray(value)) {
    return value.map((item) => clean(item, depth + 1));
  }

  const output = {};

  for (const [key, item] of Object.entries(value)) {
    if (key.startsWith("$") || key.includes(".") || key === "__proto__" || key === "constructor" || key === "prototype") {
      continue;
    }

    output[key] = clean(item, depth + 1);
  }

  return output;
};

export const sanitizeBody = (req, res, next) => {
  if (req.body && typeof req.body === "object") {
    req.body = clean(req.body);
  }

  next();
};
