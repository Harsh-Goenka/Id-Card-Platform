/* eslint-disable react-refresh/only-export-components */
import { useState } from "react";

/* ---------- Unit conversion (stored values are card pixels) ---------- */

export const unitLabel = (unit) => (unit === "inch" ? "in" : "mm");

export const toUnit = (px, card) =>
  card.unit === "inch" ? px / card.dpi : (px * 25.4) / card.dpi;

export const fromUnit = (value, card) =>
  card.unit === "inch" ? value * card.dpi : (value * card.dpi) / 25.4;

/**
 * Keeps a converted value to 0.01 card pixels, so what the user typed
 * (such as 7.5 pt) reads back the same instead of snapping to whole pixels.
 */
export const exact = (px) => Math.round(px * 100) / 100;

export const toPt = (px, card) => (px * 72) / card.dpi;
export const fromPt = (pt, card) => (pt * card.dpi) / 72;

const round = (value, digits) => {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
};

/* ---------- Building blocks ---------- */

export const inputStyle = {
  border: "1px solid var(--border)",
  background: "white",
  color: "var(--heading)",
};

export function Section({ title, children, hint }) {
  return (
    <section
      className="rounded-2xl p-4"
      style={{ background: "rgba(198,185,167,.08)", border: "1px solid var(--border)" }}
    >
      <h3
        className="mb-3 text-xs font-semibold uppercase tracking-wide"
        style={{ color: "var(--muted)" }}
      >
        {title}
      </h3>
      {children}
      {hint && (
        <p className="mt-3 text-xs leading-relaxed" style={{ color: "var(--muted)" }}>
          {hint}
        </p>
      )}
    </section>
  );
}

/**
 * Number input with a unit suffix. Keeps what the user is typing (such as
 * "12.") and applies it as soon as it is a valid number.
 */
export function NumberField({ label, value, unit, step = 0.1, min, max, digits = 1, onChange, disabled }) {
  const display = String(round(value, digits));
  const [draft, setDraft] = useState(null);

  const commit = (text) => {
    const number = Number(text.replace(",", "."));

    if (text.trim() === "" || Number.isNaN(number)) {
      return;
    }

    const clamped = Math.min(max ?? Infinity, Math.max(min ?? -Infinity, number));
    onChange(clamped);
  };

  return (
    <label className="block">
      <span className="mb-1 block text-xs font-medium" style={{ color: "var(--heading)" }}>
        {label}
      </span>
      <span
        className="flex items-center rounded-xl focus-within:ring-2"
        style={{ ...inputStyle, "--tw-ring-color": "var(--primary)", opacity: disabled ? 0.5 : 1 }}
      >
        <input
          type="number"
          inputMode="decimal"
          step={step}
          min={min}
          max={max}
          disabled={disabled}
          value={draft ?? display}
          onChange={(event) => {
            setDraft(event.target.value);
            commit(event.target.value);
          }}
          onBlur={() => setDraft(null)}
          className="w-full min-w-0 rounded-xl bg-transparent px-3 py-2.5 text-sm focus:outline-none"
        />
        <span className="pr-3 text-xs font-medium" style={{ color: "var(--muted)" }}>
          {unit}
        </span>
      </span>
    </label>
  );
}

export function SelectField({ label, value, onChange, children }) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-medium" style={{ color: "var(--heading)" }}>
        {label}
      </span>
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="w-full rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2"
        style={{ ...inputStyle, "--tw-ring-color": "var(--primary)" }}
      >
        {children}
      </select>
    </label>
  );
}

export function Segmented({ label, options, value, onChange }) {
  return (
    <div>
      {label && (
        <span className="mb-1 block text-xs font-medium" style={{ color: "var(--heading)" }}>
          {label}
        </span>
      )}
      <div
        role="radiogroup"
        aria-label={label}
        className="grid gap-1 rounded-xl p-1"
        style={{
          background: "rgba(198,185,167,.14)",
          gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))`,
        }}
      >
        {options.map((option) => {
          const active = value === option.value;
          const Icon = option.icon;

          return (
            <button
              key={option.value}
              type="button"
              role="radio"
              aria-checked={active}
              aria-label={option.label}
              title={option.title || option.label}
              onClick={() => onChange(option.value)}
              className="flex min-h-9 items-center justify-center rounded-lg px-1 py-2 text-xs font-medium transition-colors"
              style={
                active
                  ? { background: "var(--primary)", color: "white", boxShadow: "var(--shadow-sm)" }
                  : { color: "var(--heading)" }
              }
            >
              {Icon ? <Icon size={16} /> : option.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function ColorField({ label, value, onChange, compact = false }) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-medium" style={{ color: "var(--heading)" }}>
        {label}
      </span>
      <span className="flex items-center gap-2 rounded-xl px-2 py-1.5" style={inputStyle}>
        <input
          type="color"
          aria-label={label}
          value={(value || "#000000").slice(0, 7)}
          onChange={(event) => onChange(event.target.value.toUpperCase())}
          className="h-7 w-8 shrink-0 cursor-pointer rounded border-0 bg-transparent p-0"
        />
        {!compact && (
          <span className="truncate text-xs uppercase" style={{ color: "var(--muted)" }}>
            {value || "#000000"}
          </span>
        )}
      </span>
    </label>
  );
}

/** A switch row; its settings show underneath while it's on. */
export function Toggle({ label, description, checked, onChange, children }) {
  return (
    <div className="rounded-xl p-3" style={{ background: "white", border: "1px solid var(--border)" }}>
      <label className="flex cursor-pointer items-center justify-between gap-3">
        <span>
          <span className="block text-sm font-medium" style={{ color: "var(--heading)" }}>
            {label}
          </span>
          {description && (
            <span className="block text-xs" style={{ color: "var(--muted)" }}>
              {description}
            </span>
          )}
        </span>
        <input
          type="checkbox"
          role="switch"
          checked={checked}
          onChange={(event) => onChange(event.target.checked)}
          className="h-5 w-5 shrink-0 cursor-pointer"
          style={{ accentColor: "var(--primary)" }}
        />
      </label>
      {checked && children && <div className="mt-3 grid grid-cols-2 gap-3">{children}</div>}
    </div>
  );
}
