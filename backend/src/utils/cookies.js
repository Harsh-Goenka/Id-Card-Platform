const isProduction = process.env.NODE_ENV === "production";

// The site and API share a parent domain (cardengine.site and
// api.cardengine.site), so "lax" works and also blocks cross-site request
// forgery. COOKIE_SAMESITE=none is only needed if they are on unrelated domains.
const sameSite = process.env.COOKIE_SAMESITE || "lax";

export const refreshCookieOptions = {
  httpOnly: true,
  secure: isProduction || sameSite === "none",
  sameSite,
  // Only sent to the endpoints that need it.
  path: "/api/auth",
  maxAge: 7 * 24 * 60 * 60 * 1000,
};
