import { useEffect, useState } from "react";
import { isLinkUsed } from "../services/auth.service";

const MINUTE = 60_000;

/**
 * Asks the API whether an emailed link has been used yet, on any device.
 * Every 3 seconds at first, then every 15, and not while the tab is hidden.
 * Coming back to the tab asks straight away.
 */
export default function useLinkUsed(watch) {
  const [used, setUsed] = useState(false);

  useEffect(() => {
    if (!watch || used) return;

    const startedAt = Date.now();
    let timer;
    let asking = false;
    let stopped = false;

    const ask = async () => {
      clearTimeout(timer);
      if (asking || stopped || document.hidden) return;
      asking = true;

      try {
        if ((await isLinkUsed(watch)) && !stopped) {
          setUsed(true);
          return;
        }
      } catch (error) {
        // 400 means this page waited too long. Anything else is worth another try.
        if (error.response?.status === 400) stopped = true;
      } finally {
        asking = false;
      }

      const waited = Date.now() - startedAt;
      if (!stopped && waited < 60 * MINUTE) {
        timer = setTimeout(ask, waited < 5 * MINUTE ? 3000 : 15_000);
      }
    };

    timer = setTimeout(ask, 3000);
    document.addEventListener("visibilitychange", ask);
    window.addEventListener("focus", ask);

    return () => {
      stopped = true;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", ask);
      window.removeEventListener("focus", ask);
    };
  }, [watch, used]);

  return used;
}
