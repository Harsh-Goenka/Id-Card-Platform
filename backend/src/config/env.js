import dotenv from "dotenv";

dotenv.config();

const requiredEnv = [
  "PORT",
  "MONGO_URI",
  "JWT_ACCESS_SECRET",
  "JWT_REFRESH_SECRET",
  "CLIENT_URL",
  // Without these, nobody could confirm an email or reset a password.
  ...(process.env.NODE_ENV === "production" ? ["RESEND_API_KEY", "EMAIL_FROM"] : []),
];

requiredEnv.forEach((key) => {
  if (!process.env[key]) {
    throw new Error(
      `Missing required environment variable: ${key}`
    );
  }
});

const origins = process.env.CLIENT_URL.split(",").map((origin) =>
  origin.trim().replace(/\/$/, "")
);

const env = {
  PORT: Number(process.env.PORT),

  NODE_ENV:
    process.env.NODE_ENV || "development",

  MONGO_URI:
    process.env.MONGO_URI,

  JWT_ACCESS_SECRET:
    process.env.JWT_ACCESS_SECRET,

  JWT_REFRESH_SECRET:
    process.env.JWT_REFRESH_SECRET,
  
  CLIENT_URL:
    process.env.CLIENT_URL,

  // Where links in emails point: the public site if there is one.
  APP_URL:
    origins.find((origin) => origin.startsWith("https://")) || origins[0],

  RESEND_API_KEY:
    process.env.RESEND_API_KEY,

  EMAIL_FROM:
    process.env.EMAIL_FROM,
};

export default env;