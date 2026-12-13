import { rateLimit } from "express-rate-limit";

const minutes = (count) => count * 60 * 1000;

const limitMessage = (message) => ({ success: false, message });

/** General API limit per IP. */
export const apiLimiter = rateLimit({
  windowMs: minutes(15),
  limit: 600,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: limitMessage("Too many requests. Please wait a few minutes and try again."),
});

/** Sign-in and sign-up: slows down password guessing and mass sign-ups. */
export const authLimiter = rateLimit({
  windowMs: minutes(15),
  limit: 20,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  message: limitMessage("Too many attempts. Please wait 15 minutes and try again."),
});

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
