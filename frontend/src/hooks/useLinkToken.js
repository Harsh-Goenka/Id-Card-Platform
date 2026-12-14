import { useEffect, useState } from "react";

/**
 * Reads the token from an emailed link (/page#token=...), then removes it
 * from the address bar so it doesn't stay in the browser history.
 */
export default function useLinkToken() {
  const [token] = useState(() => new URLSearchParams(window.location.hash.slice(1)).get("token") || "");

  useEffect(() => {
    if (window.location.hash) {
      window.history.replaceState(window.history.state, "", window.location.pathname);
    }
  }, []);

  return token;
}
