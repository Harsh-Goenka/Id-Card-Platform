import express from "express";
import cors from "cors";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import mongoose from "mongoose";

import authRoutes from "./modules/auth/auth.routes.js";
import projectRoutes from "./modules/projects/project.routes.js";
import errorHandler from "./middleware/errorHandler.js";
import requestId from "./middleware/requestId.middleware.js";
import {
  apiLimiter,
  authLimiter,
  sanitizeBody,
} from "./middleware/security.middleware.js";

// Treat user-supplied query values as literals, never as operators.
mongoose.set("sanitizeFilter", true);

const app = express();

// Render (and most hosts) put one proxy in front: trust it for the client IP.
app.set("trust proxy", 1);
app.disable("x-powered-by");

app.use(requestId);

// JSON API only: forbid everything a browser could load from it.
app.use(
  helmet({
    contentSecurityPolicy: {
      useDefaults: false,
      directives: {
        defaultSrc: ["'none'"],
        frameAncestors: ["'none'"],
      },
    },
    crossOriginResourcePolicy: { policy: "same-site" },
    strictTransportSecurity: { maxAge: 31536000, includeSubDomains: true },
  })
);

// Only the site's own front end may call the API with credentials.
const allowedOrigins = process.env.CLIENT_URL.split(",").map((origin) =>
  origin.trim().replace(/\/$/, "")
);

app.use(
  cors({
    origin: (origin, callback) => {
      // Requests without an Origin (health checks, same-origin) are fine.
      callback(null, !origin || allowedOrigins.includes(origin));
    },
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE"],
    allowedHeaders: ["Content-Type", "Authorization"],
    maxAge: 600,
  })
);

// TEMPORARY: shows how the host forwards the visitor's IP. Remove after checking.
app.get("/api/_ipcheck", (req, res) => {
  res.json({
    ip: req.ip,
    ips: req.ips,
    xff: req.headers["x-forwarded-for"] || null,
    cf: req.headers["cf-connecting-ip"] || null,
    trueClient: req.headers["true-client-ip"] || null,
    xReal: req.headers["x-real-ip"] || null,
  });
});

app.get("/api/health", (req, res) => {
  res.status(200).json({ success: true, message: "Server Running" });
});

app.use("/api", apiLimiter);
app.use(express.json({ limit: "300kb" }));
app.use(sanitizeBody);
app.use(cookieParser());

app.use(
  ["/api/auth/login", "/api/auth/register", "/api/auth/google"],
  authLimiter
);

app.use("/api/auth", authRoutes);
app.use("/api/projects", projectRoutes);

app.use("/api", (req, res) => {
  res.status(404).json({ success: false, message: "Not found" });
});

app.use(errorHandler);

export default app;
