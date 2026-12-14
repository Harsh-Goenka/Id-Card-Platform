import { ZodError } from "zod";

const isProduction = process.env.NODE_ENV === "production";

// eslint-disable-next-line no-unused-vars
const errorHandler = (err, req, res, next) => {
  if (err instanceof ZodError) {
    return res.status(400).json({
      success: false,
      message: err.issues[0]?.message || "Validation failed",
      errors: err.issues.map((issue) => ({
        field: issue.path.join("."),
        message: issue.message,
      })),
    });
  }

  // Expired or tampered tokens mean "sign in again", not a server fault.
  if (err.name === "TokenExpiredError" || err.name === "JsonWebTokenError" || err.name === "NotBeforeError") {
    return res.status(401).json({ success: false, message: "Session expired. Please sign in again." });
  }

  if (err.name === "CastError") {
    return res.status(404).json({ success: false, message: "Not found" });
  }

  if (err.type === "entity.too.large") {
    return res.status(413).json({ success: false, message: "Request is too large." });
  }

  if (err.type === "entity.parse.failed") {
    return res.status(400).json({ success: false, message: "Malformed request." });
  }

  if (err.code === 11000) {
    return res.status(409).json({ success: false, message: "That already exists." });
  }

  const status = err.statusCode || 500;

  if (status >= 500) {
    console.error(`[${req.requestId || "-"}]`, err);
  }

  return res.status(status).json({
    success: false,
    // Never leak internal details from unexpected errors.
    message: status >= 500 && isProduction ? "Something went wrong. Please try again." : err.message || "Something went wrong.",
    ...(err.isOperational && err.code && { code: err.code, data: err.data }),
  });
};

export default errorHandler;
