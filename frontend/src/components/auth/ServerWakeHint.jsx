import { useEffect, useState } from "react";

/**
 * Shown under a submit button when the request takes a while: the free
 * server sleeps when idle and needs up to a minute to start.
 */
export default function ServerWakeHint({ active }) {
  const [slow, setSlow] = useState(false);

  useEffect(() => {
    if (!active) {
      return undefined;
    }

    const timer = setTimeout(() => setSlow(true), 3000);

    return () => {
      clearTimeout(timer);
      setSlow(false);
    };
  }, [active]);

  if (!active || !slow) {
    return null;
  }

  return (
    <p role="status" className="mt-3 text-center text-sm" style={{ color: "var(--muted)" }}>
      Waking up the demo server. The first sign-in after a quiet spell can take up to a
      minute; please keep this page open.
    </p>
  );
}
