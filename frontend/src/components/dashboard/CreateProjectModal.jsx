import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { FolderPlus, Ruler, X } from "lucide-react";

// Common ID card sizes (mm). CR80 is the standard bank/ID card size.
const PRESETS = [
  { label: "Common ID, wide", width: 87, height: 55 },
  { label: "Common ID, upright", width: 55, height: 87 },
  { label: "Bank-card size (CR80)", width: 85.6, height: 54 },
  { label: "Large badge", width: 70, height: 100 },
];

const DPI_SUGGESTIONS = [150, 200, 300, 400, 600];

const fieldStyle = {
  border: "1px solid var(--border)",
  background: "white",
  color: "var(--heading)",
};

const fieldClass =
  "w-full rounded-xl px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-[var(--primary)]";

function Label({ htmlFor, children, hint }) {
  return (
    <label htmlFor={htmlFor} className="mb-1.5 block text-sm font-medium" style={{ color: "var(--heading)" }}>
      {children}
      {hint && (
        <span className="ml-1 font-normal" style={{ color: "var(--muted)" }}>
          {hint}
        </span>
      )}
    </label>
  );
}

function Choice({ name, value, current, onChange, title, description }) {
  const active = value === current;

  return (
    <label
      className="flex cursor-pointer gap-3 rounded-xl p-3 transition-colors"
      style={{
        background: "white",
        border: `1.5px solid ${active ? "var(--primary)" : "var(--border)"}`,
      }}
    >
      <input
        type="radio"
        name={name}
        value={value}
        checked={active}
        onChange={() => onChange(value)}
        className="mt-0.5 h-4 w-4 shrink-0"
        style={{ accentColor: "var(--primary)" }}
      />
      <span>
        <span className="block text-sm font-semibold" style={{ color: "var(--heading)" }}>
          {title}
        </span>
        <span className="block text-xs" style={{ color: "var(--muted)" }}>
          {description}
        </span>
      </span>
    </label>
  );
}

export default function CreateProjectModal({ open, onClose, onCreate }) {
  const [form, setForm] = useState({
    name: "",
    description: "",
    card: { width: 87, height: 55, dpi: 300, unit: "mm", sides: "single" },
  });

  if (!open) return null;

  const setCard = (changes) => setForm((previous) => ({ ...previous, card: { ...previous.card, ...changes } }));
  const unit = form.card.unit === "inch" ? "in" : "mm";

  const sizeOk =
    form.card.width > 0 &&
    form.card.height > 0 &&
    Number.isInteger(form.card.dpi) &&
    form.card.dpi >= 72 &&
    form.card.dpi <= 1200;

  const valid =
    form.name.trim().length >= 3 &&
    form.card.width > 0 &&
    form.card.height > 0 &&
    Number.isInteger(form.card.dpi) &&
    form.card.dpi >= 72 &&
    form.card.dpi <= 1200;

  const handleSubmit = (event) => {
    event.preventDefault();

    if (valid) {
      onCreate({ ...form, name: form.name.trim() });
    }
  };

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 backdrop-blur-sm sm:items-center sm:p-6"
        onMouseDown={(event) => {
          if (event.target === event.currentTarget) {
            onClose();
          }
        }}
      >
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 24 }}
          transition={{ duration: 0.25 }}
          role="dialog"
          aria-modal="true"
          aria-labelledby="create-project-title"
          className="relative flex max-h-[94vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-[28px] sm:rounded-[32px]"
          style={{ background: "var(--surface)", border: "1px solid var(--border)", boxShadow: "var(--shadow-lg)" }}
        >
          <div className="flex items-start justify-between gap-4 px-6 pb-4 pt-6 sm:px-8 sm:pt-8">
            <div className="flex items-center gap-4">
              <div
                className="hidden h-14 w-14 items-center justify-center rounded-2xl sm:flex"
                style={{ background: "rgba(89,99,87,.10)" }}
              >
                <FolderPlus size={28} color="var(--primary)" />
              </div>
              <div>
                <h2 id="create-project-title" className="text-2xl font-bold sm:text-3xl" style={{ color: "var(--heading)" }}>
                  Create project
                </h2>
                <p className="mt-1 text-sm" style={{ color: "var(--muted)" }}>
                  One project = one card design, filled from one spreadsheet.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition hover:bg-black/5"
            >
              <X size={20} />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
            <div className="flex-1 space-y-6 overflow-y-auto px-6 pb-6 sm:px-8">
              <div>
                <Label htmlFor="project-name">Project name</Label>
                <input
                  id="project-name"
                  name="name"
                  value={form.name}
                  onChange={(event) => setForm({ ...form, name: event.target.value })}
                  required
                  minLength={3}
                  maxLength={100}
                  placeholder="College ID cards 2026"
                  className={fieldClass}
                  style={fieldStyle}
                />
                {form.name.trim().length > 0 && form.name.trim().length < 3 && (
                  <p className="mt-1 text-xs" style={{ color: "#A23B2C" }}>
                    Use at least 3 characters.
                  </p>
                )}
              </div>

              <div>
                <Label htmlFor="project-description" hint="(optional)">
                  Description
                </Label>
                <textarea
                  id="project-description"
                  value={form.description}
                  onChange={(event) => setForm({ ...form, description: event.target.value })}
                  rows={2}
                  maxLength={500}
                  placeholder="e.g. First-year students, printed in July"
                  className={`${fieldClass} resize-none`}
                  style={fieldStyle}
                />
              </div>

              <div>
                <Label>Printed sides</Label>
                <div className="grid gap-2 sm:grid-cols-2">
                  <Choice
                    name="sides"
                    value="single"
                    current={form.card.sides}
                    onChange={(sides) => setCard({ sides })}
                    title="Front only"
                    description="All details on one side."
                  />
                  <Choice
                    name="sides"
                    value="double"
                    current={form.card.sides}
                    onChange={(sides) => setCard({ sides })}
                    title="Front and back"
                    description="Two templates; details split across both sides."
                  />
                </div>
              </div>

              <div className="rounded-2xl p-5" style={{ background: "rgba(198,185,167,.10)" }}>
                <div className="mb-4 flex items-center gap-2">
                  <Ruler size={18} color="var(--primary)" />
                  <h3 className="font-semibold" style={{ color: "var(--heading)" }}>
                    Card size
                  </h3>
                </div>

                <div className="mb-4 flex flex-wrap gap-2">
                  {PRESETS.map((preset) => {
                    const active =
                      form.card.unit === "mm" &&
                      form.card.width === preset.width &&
                      form.card.height === preset.height;

                    return (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() => setCard({ unit: "mm", width: preset.width, height: preset.height })}
                        className="rounded-full px-3 py-1.5 text-xs font-medium transition-colors"
                        style={
                          active
                            ? { background: "var(--primary)", color: "white" }
                            : { background: "white", color: "var(--heading)", border: "1px solid var(--border)" }
                        }
                      >
                        {preset.label} · {preset.width} × {preset.height} mm
                      </button>
                    );
                  })}
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="card-width" hint={`(${unit})`}>
                      Width
                    </Label>
                    <input
                      id="card-width"
                      type="number"
                      inputMode="decimal"
                      step="any"
                      min="1"
                      value={form.card.width}
                      onChange={(event) => setCard({ width: Number(event.target.value) })}
                      className={fieldClass}
                      style={fieldStyle}
                    />
                  </div>
                  <div>
                    <Label htmlFor="card-height" hint={`(${unit})`}>
                      Height
                    </Label>
                    <input
                      id="card-height"
                      type="number"
                      inputMode="decimal"
                      step="any"
                      min="1"
                      value={form.card.height}
                      onChange={(event) => setCard({ height: Number(event.target.value) })}
                      className={fieldClass}
                      style={fieldStyle}
                    />
                  </div>
                  <div>
                    <Label htmlFor="card-unit">Unit</Label>
                    <select
                      id="card-unit"
                      value={form.card.unit}
                      onChange={(event) => {
                        const next = event.target.value;

                        if (next === form.card.unit) return;

                        // Convert the size so the card stays the same physical size.
                        const factor = next === "inch" ? 1 / 25.4 : 25.4;
                        const convert = (value) => Math.round(value * factor * 1000) / 1000;
                        setCard({ unit: next, width: convert(form.card.width), height: convert(form.card.height) });
                      }}
                      className={fieldClass}
                      style={fieldStyle}
                    >
                      <option value="mm">Millimetres (mm)</option>
                      <option value="inch">Inches (in)</option>
                    </select>
                  </div>
                  <div>
                    <Label htmlFor="card-dpi" hint="(DPI)">
                      Print quality
                    </Label>
                    <input
                      id="card-dpi"
                      type="number"
                      inputMode="numeric"
                      list="dpi-suggestions"
                      step="1"
                      min="72"
                      max="1200"
                      value={Number.isNaN(form.card.dpi) ? "" : form.card.dpi}
                      onChange={(event) => setCard({ dpi: event.target.valueAsNumber })}
                      className={fieldClass}
                      style={fieldStyle}
                    />
                    <datalist id="dpi-suggestions">
                      {DPI_SUGGESTIONS.map((dpi) => (
                        <option key={dpi} value={dpi} />
                      ))}
                    </datalist>
                    <div className="mt-1.5 flex flex-wrap gap-1">
                      {DPI_SUGGESTIONS.map((dpi) => (
                        <button
                          key={dpi}
                          type="button"
                          onClick={() => setCard({ dpi })}
                          className="rounded-full px-2 py-0.5 text-[11px] font-medium"
                          style={
                            form.card.dpi === dpi
                              ? { background: "var(--primary)", color: "white" }
                              : { background: "white", color: "var(--muted)", border: "1px solid var(--border)" }
                          }
                        >
                          {dpi}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
                {!(form.card.dpi >= 72 && form.card.dpi <= 1200 && Number.isInteger(form.card.dpi)) && (
                  <p className="mt-3 text-xs" style={{ color: "#A23B2C" }}>
                    Print quality must be a whole number from 72 to 1200 DPI. 300 is the usual for ID cards.
                  </p>
                )}
                {sizeOk && (
                <p className="mt-3 text-xs" style={{ color: "var(--muted)" }}>
                  Cards are made at{" "}
                  {Math.round((form.card.unit === "inch" ? form.card.width : form.card.width / 25.4) * form.card.dpi)} ×{" "}
                  {Math.round((form.card.unit === "inch" ? form.card.height : form.card.height / 25.4) * form.card.dpi)} px,
                  which prints at exactly {form.card.width} × {form.card.height} {unit}.
                </p>
                )}
              </div>
            </div>

            <div
              className="flex flex-col-reverse gap-2 px-6 py-4 sm:flex-row sm:justify-end sm:px-8"
              style={{ borderTop: "1px solid var(--border)" }}
            >
              <button
                type="button"
                onClick={onClose}
                className="rounded-2xl px-7 py-3 text-sm font-semibold"
                style={{ border: "1px solid var(--border)", color: "var(--heading)" }}
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!valid}
                className="rounded-2xl px-8 py-3 text-sm font-semibold text-white transition-all duration-300 disabled:cursor-not-allowed disabled:opacity-50"
                style={{ background: "var(--primary)", boxShadow: valid ? "var(--shadow-md)" : "none" }}
              >
                Create project
              </button>
            </div>
          </form>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
