import { useEffect, useRef } from "react";
import { AlertTriangle, CheckCircle2, Loader2 } from "lucide-react";

const formatTime = (seconds) => {
  if (!Number.isFinite(seconds) || seconds < 1) {
    return "a moment";
  }

  if (seconds < 60) {
    return `${Math.ceil(seconds)} s`;
  }

  return `${Math.floor(seconds / 60)} min ${Math.round(seconds % 60)} s`;
};

/** Progress, result and error states for card generation. */
export default function GenerationDialog({ state, onCancel, onClose }) {
  const buttonRef = useRef(null);
  const open = state.phase !== "idle";

  useEffect(() => {
    if (open) {
      buttonRef.current?.focus();
    }
  }, [open, state.phase]);

  if (!open) {
    return null;
  }

  const percent = state.total ? Math.round((state.done / state.total) * 100) : 0;
  const elapsed = state.elapsed || 0;
  const rate = elapsed > 0 ? state.done / elapsed : 0;
  const remaining = rate > 0 ? (state.total - state.done) / rate : Infinity;
  const working = state.phase === "rendering" || state.phase === "finishing";

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: "rgba(38,37,35,.35)", backdropFilter: "blur(4px)" }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="generation-title"
        aria-live="polite"
        className="w-full max-w-md rounded-3xl p-7"
        style={{
          background: "var(--surface)",
          border: "1px solid var(--border)",
          boxShadow: "var(--shadow-lg)",
        }}
      >
        {working && (
          <>
            <div className="flex items-center gap-3">
              <Loader2 className="animate-spin" size={22} color="var(--primary)" />
              <h2 id="generation-title" className="text-xl font-bold" style={{ color: "var(--heading)" }}>
                {state.phase === "finishing" ? "Packing your files" : "Generating cards"}
              </h2>
            </div>

            <p className="mt-2 text-sm" style={{ color: "var(--muted)" }}>
              Cards are made on this device, so your files never leave it. Keep this tab open.
            </p>

            <div
              className="mt-6 h-2 w-full overflow-hidden rounded-full"
              style={{ background: "rgba(198,185,167,.25)" }}
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={state.total}
              aria-valuenow={state.done}
              aria-label="Cards generated"
            >
              <div
                className="h-full rounded-full transition-[width] duration-200"
                style={{ width: `${percent}%`, background: "var(--primary)" }}
              />
            </div>

            <div className="mt-3 flex justify-between text-sm" style={{ color: "var(--heading)" }}>
              <span className="font-semibold tabular-nums">
                {state.done.toLocaleString()} / {state.total.toLocaleString()} cards
              </span>
              <span className="tabular-nums" style={{ color: "var(--muted)" }}>
                {state.phase === "finishing"
                  ? "Adding the print PDF"
                  : state.done > 0
                    ? `About ${formatTime(remaining)} left`
                    : "Starting"}
              </span>
            </div>

            <button
              ref={buttonRef}
              type="button"
              onClick={onCancel}
              className="secondary-btn mt-6 w-full rounded-2xl py-3 text-sm font-semibold"
              style={{ color: "var(--heading)" }}
            >
              Cancel generation
            </button>
          </>
        )}

        {state.phase === "done" && (
          <>
            <div className="flex items-center gap-3">
              <CheckCircle2 size={24} color="#4F7A63" />
              <h2 id="generation-title" className="text-xl font-bold" style={{ color: "var(--heading)" }}>
                {state.total.toLocaleString()} cards ready
              </h2>
            </div>

            <p className="mt-3 text-sm leading-relaxed" style={{ color: "var(--heading)" }}>
              {state.savedTo ? (
                <>
                  Saved as <span className="font-semibold">{state.savedTo}</span>
                </>
              ) : (
                "The ZIP file is in your downloads"
              )}{" "}
              {state.seconds < 1 ? "in under a second" : `in ${formatTime(state.seconds)}`}. It holds{" "}
              {state.sides > 1 ? "a front and a back JPEG for each card" : "one JPEG per card"}, at
              true print size, and <span className="font-semibold">print-sheets.pdf</span>, ready to
              print.
            </p>

            {state.missingPhotos > 0 && (
              <p
                className="mt-4 flex gap-2 rounded-2xl p-3 text-sm"
                style={{ background: "#FBF1E4", color: "#7A4B12" }}
              >
                <AlertTriangle size={18} className="shrink-0" />
                {state.missingPhotos} {state.missingPhotos === 1 ? "card has" : "cards have"} no photo,
                because no file name matched. Check the photo names, then generate again.
              </p>
            )}

            {state.badCodes > 0 && (
              <p
                className="mt-3 flex gap-2 rounded-2xl p-3 text-sm"
                style={{ background: "#FBF1E4", color: "#7A4B12" }}
              >
                <AlertTriangle size={18} className="shrink-0" />
                {state.badCodes} {state.badCodes === 1 ? "card is" : "cards are"} missing a barcode,
                because the value didn't suit the barcode type (for example letters in an EAN-13).
                Choose another type, such as Code 128 or QR code, and generate again.
              </p>
            )}

            <button
              ref={buttonRef}
              type="button"
              onClick={onClose}
              className="primary-btn mt-6 w-full rounded-2xl py-3 text-sm font-semibold text-white"
              style={{ background: "var(--primary)" }}
            >
              Back to editor
            </button>
          </>
        )}

        {state.phase === "error" && (
          <>
            <div className="flex items-center gap-3">
              <AlertTriangle size={24} color="#A23B2C" />
              <h2 id="generation-title" className="text-xl font-bold" style={{ color: "var(--heading)" }}>
                Cards weren&apos;t generated
              </h2>
            </div>
            <p className="mt-3 text-sm leading-relaxed" style={{ color: "var(--heading)" }}>
              {state.message}
            </p>
            <button
              ref={buttonRef}
              type="button"
              onClick={onClose}
              className="primary-btn mt-6 w-full rounded-2xl py-3 text-sm font-semibold text-white"
              style={{ background: "var(--primary)" }}
            >
              Back to editor
            </button>
          </>
        )}
      </div>
    </div>
  );
}
