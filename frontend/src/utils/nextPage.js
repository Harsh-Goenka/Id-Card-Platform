/** The log-in address that brings someone back to `path` afterwards. */
export const loginPath = (path) => `/login?next=${encodeURIComponent(path)}`;

/** Where to go after logging in. Only pages of this site are accepted. */
export const nextPage = (search) => {
  const next = new URLSearchParams(search).get("next") || "";

  return /^\/(dashboard|account|projects\/[\w-]+)$/.test(next) ? next : "/dashboard";
};
