import { Loader2 } from "lucide-react";

import { useAuth } from "../../context/AuthContext";

/** Full-page wait while the saved session is checked. */
export default function SessionLoader() {
  const { waking } = useAuth();

  return (
    <div
      className="flex min-h-screen flex-col items-center justify-center gap-3 p-6 text-center"
      style={{ background: "var(--background)", color: "var(--heading)" }}
      role="status"
    >
      <Loader2 size={28} className="animate-spin" color="var(--primary)" />
      <p className="font-medium">{waking ? "Waking up the server…" : "Signing you in…"}</p>
      {waking && (
        <p className="max-w-sm text-sm" style={{ color: "var(--muted)" }}>
          The demo server sleeps when nobody is using it. The first visit can take up to a
          minute; after that it&apos;s instant.
        </p>
      )}
    </div>
  );
}
