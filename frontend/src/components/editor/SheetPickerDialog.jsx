import { useEffect, useState } from "react";
import { FileSpreadsheet, Layers, X } from "lucide-react";

/**
 * Shown when an Excel file has more than one sheet with data. The user
 * picks one sheet, or all of them stacked together when their columns match.
 */
export default function SheetPickerDialog({ fileName, sheets, canCombine, onCancel, onChoose }) {
  const [choice, setChoice] = useState(sheets[0]?.name);
  const total = sheets.reduce((sum, sheet) => sum + sheet.rowCount, 0);

  useEffect(() => {
    const onKey = (event) => {
      if (event.key === "Escape") onCancel();
    };

    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onCancel]);

  const options = [
    ...sheets.map((sheet) => ({
      value: sheet.name,
      icon: FileSpreadsheet,
      title: sheet.name,
      detail: `${sheet.rowCount.toLocaleString()} ${sheet.rowCount === 1 ? "row" : "rows"} · ${sheet.headers
        .slice(0, 4)
        .join(", ")}${sheet.headers.length > 4 ? "…" : ""}`,
    })),
    ...(canCombine
      ? [
          {
            value: "__all__",
            icon: Layers,
            title: `All sheets together`,
            detail: `${total.toLocaleString()} rows. Adds a "Sheet" column you can print, e.g. the class name.`,
          },
        ]
      : []),
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4"
      style={{ background: "rgba(38,37,35,.35)", backdropFilter: "blur(4px)" }}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onCancel();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="sheet-title"
        className="flex max-h-[90vh] w-full max-w-md flex-col overflow-hidden rounded-t-3xl sm:rounded-3xl"
        style={{ background: "var(--surface)", border: "1px solid var(--border)", boxShadow: "var(--shadow-lg)" }}
      >
        <div className="flex items-start justify-between gap-4 px-6 pb-3 pt-6">
          <div>
            <h2 id="sheet-title" className="text-xl font-bold" style={{ color: "var(--heading)" }}>
              Which sheet?
            </h2>
            <p className="mt-1 text-sm" style={{ color: "var(--muted)" }}>
              {fileName} has {sheets.length} sheets with data. Cards are made from one sheet
              {canCombine ? ", or all of them together." : "."}
            </p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Close"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl hover:bg-black/5"
            style={{ color: "var(--heading)" }}
          >
            <X size={18} />
          </button>
        </div>

        <div role="radiogroup" aria-labelledby="sheet-title" className="space-y-2 overflow-y-auto px-6 pb-4">
          {options.map((option) => {
            const active = choice === option.value;
            const Icon = option.icon;

            return (
              <button
                key={option.value}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => setChoice(option.value)}
                className="flex w-full items-start gap-3 rounded-2xl p-3 text-left transition-colors"
                style={{
                  background: active ? "rgba(89,99,87,.08)" : "white",
                  border: `1.5px solid ${active ? "var(--primary)" : "var(--border)"}`,
                }}
              >
                <Icon size={18} className="mt-0.5 shrink-0" color="var(--primary)" />
                <span className="min-w-0">
                  <span className="block truncate text-sm font-semibold" style={{ color: "var(--heading)" }}>
                    {option.title}
                  </span>
                  <span className="block text-xs" style={{ color: "var(--muted)" }}>
                    {option.detail}
                  </span>
                </span>
              </button>
            );
          })}
          {!canCombine && (
            <p className="pt-1 text-xs" style={{ color: "var(--muted)" }}>
              The sheets have different columns, so they can&apos;t be combined.
            </p>
          )}
        </div>

        <div
          className="flex flex-col-reverse gap-2 px-6 py-4 sm:flex-row sm:justify-end"
          style={{ borderTop: "1px solid var(--border)" }}
        >
          <button
            type="button"
            onClick={onCancel}
            className="secondary-btn rounded-2xl px-5 py-3 text-sm font-semibold"
            style={{ color: "var(--heading)" }}
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => onChoose(choice === "__all__" ? { combine: true } : { sheet: choice })}
            className="rounded-2xl px-6 py-3 text-sm font-semibold text-white"
            style={{ background: "var(--primary)", boxShadow: "var(--shadow-md)" }}
          >
            {choice === "__all__" ? "Use all sheets" : "Use this sheet"}
          </button>
        </div>
      </div>
    </div>
  );
}
