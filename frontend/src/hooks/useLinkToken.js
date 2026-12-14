import { useEffect, useState } from "react";

const readToken = () => new URLSearchParams(window.location.hash.slice(1)).get("token") || "";

/**
 * Reads the token from an emailed link (/page#token=...), then removes it
 * from the address bar so it doesn't stay in the browser history. Opening
 * another link in the same tab only changes the hash, so that is noticed too.
 */
export default function useLinkToken() {
  const [token, setToken] = useState(readToken);

  useEffect(() => {
    const takeToken = () => {
      const next = readToken();
      if (next) setToken(next);

      if (window.location.hash) {
        window.history.replaceState(window.history.state, "", window.location.pathname);
      }
    };

    takeToken();
    window.addEventListener("hashchange", takeToken);
    return () => window.removeEventListener("hashchange", takeToken);
  }, []);

  return token;
}
