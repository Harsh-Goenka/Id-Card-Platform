import { useEffect, useRef } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { CheckCircle2, Loader2, LogOut } from "lucide-react";

export default function LeaveProjectDialog({
  open,
  leaving,
  dirty,
  generating,
  projectName,
  onStay,
  onLeave,
}) {
  const stayRef = useRef(null);
  const latest = useRef({ leaving, onStay });

  useEffect(() => {
    latest.current = { leaving, onStay };
  }, [leaving, onStay]);

  // Focus "Stay" (the safe choice) once on open; Escape closes.
  useEffect(() => {
    if (!open) return;

    const previouslyFocused = document.activeElement;
    stayRef.current?.focus();

    const handleKeyDown = (event) => {
      if (event.key === "Escape" && !latest.current.leaving) {
        event.preventDefault();
        event.stopPropagation();
        latest.current.onStay();
      }
    };

    window.addEventListener("keydown", handleKeyDown, true);

    return () => {
      window.removeEventListener("keydown", handleKeyDown, true);
      previouslyFocused?.focus?.();
    };
  }, [open]);

  const message = generating
    ? "Your cards are still being generated. If you leave now, the download will be lost."
    : dirty
      ? "Your latest changes will be saved before you leave."
      : "All your changes are saved. You can come back to this project any time from the dashboard.";

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-[100] flex items-center justify-center px-6"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
          style={{
            background: "rgba(38,37,35,.35)",
            backdropFilter: "blur(4px)",
          }}
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !leaving) onStay();
          }}
        >
          <motion.div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="leave-project-title"
            aria-describedby="leave-project-message"
            initial={{ opacity: 0, y: 12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.98 }}
            transition={{ duration: 0.18 }}
            className="w-full max-w-md rounded-[28px] p-8"
            style={{
              background: "var(--surface)",
              border: "1px solid var(--border)",
              boxShadow: "var(--shadow-lg)",
            }}
          >
            <div
              className="flex h-12 w-12 items-center justify-center rounded-2xl"
              style={{ background: "rgba(89,99,87,.10)" }}
            >
              <LogOut size={22} color="var(--primary)" />
            </div>

            <h2
              id="leave-project-title"
              className="mt-5 text-2xl font-bold"
              style={{ color: "var(--heading)" }}
            >
              Leave this project?
            </h2>

            <p
              id="leave-project-message"
              className="mt-3 leading-7"
              style={{ color: "var(--muted)" }}
            >
              You're leaving{" "}
              <span className="font-semibold" style={{ color: "var(--heading)" }}>
                {projectName}
              </span>
              . {message}
            </p>

            {!generating && (
              <div
                className="mt-5 flex items-center gap-2 rounded-2xl px-4 py-3 text-sm"
                style={{
                  background: "rgba(135,150,123,.10)",
                  color: "var(--text)",
                }}
              >
                <CheckCircle2 size={16} color="var(--success)" />
                Changes are saved automatically as you work.
              </div>
            )}

            <div className="mt-8 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
              <button
                ref={stayRef}
                type="button"
                onClick={onStay}
                disabled={leaving}
                className="secondary-btn rounded-2xl px-6 py-3 font-medium disabled:opacity-50"
                style={{ color: "var(--heading)" }}
              >
                Stay in project
              </button>

              <button
                type="button"
                onClick={onLeave}
                disabled={leaving}
                className="primary-btn inline-flex items-center justify-center gap-2 rounded-2xl px-6 py-3 font-medium disabled:cursor-wait disabled:opacity-80"
              >
                {leaving && <Loader2 size={16} className="animate-spin" />}
                {leaving
                  ? "Saving..."
                  : generating
                    ? "Leave anyway"
                    : dirty
                      ? "Save and exit"
                      : "Exit project"}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
