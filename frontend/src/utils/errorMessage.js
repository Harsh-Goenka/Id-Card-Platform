/** What to tell someone when a request fails: the server's words, or why it never answered. */
export const errorMessage = (error, fallback = "Something went wrong. Please try again.") => {
  if (error.response) {
    return error.response.data?.message || fallback;
  }

  return navigator.onLine
    ? "We couldn't reach the server. Please try again in a moment."
    : "You're offline. Check your connection and try again.";
};
