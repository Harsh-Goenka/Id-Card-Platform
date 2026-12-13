import { useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, Printer, RotateCcw, Sparkles, X } from "lucide-react";

import {
  DEFAULT_PRINT,
  PAGE_SIZES,
  computePrintLayout,
} from "../../lib/generator/pdfWriter";
import { NumberField, Segmented, SelectField } from "./panelFields";
import { cellText } from "../../lib/render/cardRenderer";

const round = (value) => Math.round(value * 10) / 10;

/** Drawing of one print sheet, so the user sees exactly what they'll get. */
function PagePreview({ layout, card, twoSided }) {
  const { page } = layout;
  const scale = 220 / Math.max(page.width, page.height);
  const width = page.width * scale;
  const height = page.height * scale;
  const slots = [];

  if (!layout.error) {
    for (let row = 0; row < layout.rows; row += 1) {
      for (let column = 0; column < layout.columns; column += 1) {
        const x = layout.left + column * (layout.slotWidth + layout.gapX);
        const y = layout.top + row * (layout.slotHeight + layout.gapY);

        if (layout.pair) {
          // Front then back, side by side (turned with the slot if rotated).
          const along = card.widthMm + layout.gap;
          const parts = layout.rotate
            ? [
                // Turned slots run bottom to top: the front is the lower card.
                { x, y: y + along, w: layout.slotWidth, h: card.widthMm, back: false },
                { x, y, w: layout.slotWidth, h: card.widthMm, back: true },
              ]
            : [
                { x, y, w: card.widthMm, h: layout.slotHeight, back: false },
                { x: x + along, y, w: card.widthMm, h: layout.slotHeight, back: true },
              ];
          parts.forEach((part, index) => slots.push({ ...part, key: `${row}-${column}-${index}` }));
        } else {
          slots.push({ x, y, w: layout.slotWidth, h: layout.slotHeight, back: false, key: `${row}-${column}` });
        }
      }
    }
  }

  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${page.width} ${page.height}`}
      role="img"
      aria-label={`Page preview: ${layout.error ? "cards don't fit" : `${layout.perPage} cards per page`}`}
      className="mx-auto block"
      style={{ background: "white", boxShadow: "var(--shadow-md)", borderRadius: 2 }}
    >
      <rect
        x={layout.margin}
        y={layout.margin}
        width={Math.max(0, page.width - layout.margin * 2)}
        height={Math.max(0, page.height - layout.margin * 2)}
        fill="none"
        stroke="#C6B9A7"
        strokeDasharray="3 2"
        strokeWidth={0.6}
      />
      {slots.map((slot) => (
        <g key={slot.key}>
          <rect
            x={slot.x}
            y={slot.y}
            width={slot.w}
            height={slot.h}
            rx={1.5}
            fill={slot.back ? "#E9E4DC" : "#DDE3DB"}
            stroke="#596357"
            strokeWidth={0.5}
          />
          {twoSided && (
            <text
              x={slot.x + slot.w / 2}
              y={slot.y + slot.h / 2}
              textAnchor="middle"
              dominantBaseline="middle"
              fontSize={Math.min(slot.w, slot.h) * 0.22}
              fill="#596357"
            >
              {slot.back ? "B" : "F"}
            </text>
          )}
        </g>
      ))}
    </svg>
  );
}

/**
 * Asks how to lay the cards out on paper before generating. Starts from the
 * project's last settings (or the defaults) and blocks layouts that don't fit.
 */
export default function PrintSettingsDialog({
  open,
  initial,
  card,
  pixels,
  rowCount,
  rows,
  labelColumn,
  twoSided,
  onCancel,
  onGenerate,
}) {
  // Which spreadsheet rows to make cards for (1-based, inclusive).
  const [range, setRange] = useState({ mode: "all", from: 1, to: rowCount });
  const [settings, setSettings] = useState(() => {
    const merged = { ...DEFAULT_PRINT, ...initial };
    // Older saved settings had one spacing for both directions.
    const old = initial?.gap ?? DEFAULT_PRINT.gapX;
    delete merged.gap;
    return { ...merged, gapX: initial?.gapX ?? old, gapY: initial?.gapY ?? old };
  });
  const dialogRef = useRef(null);

  useEffect(() => {
    if (!open) {
      return undefined;
    }

    dialogRef.current?.focus();

    const onKey = (event) => {
      if (event.key === "Escape") {
        onCancel();
      }
    };

    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onCancel]);

  const sides = twoSided ? 2 : 1;
  const layout = useMemo(() => computePrintLayout(card, settings, sides), [card, settings, sides]);

  if (!open) {
    return null;
  }

  const update = (changes) => setSettings((previous) => ({ ...previous, ...changes }));
  const someRows = range.mode === "some";
  const rangeError = !someRows
    ? null
    : !Number.isInteger(range.from) || !Number.isInteger(range.to)
      ? "Use whole row numbers."
      : range.from < 1 || range.to > rowCount
        ? `Rows go from 1 to ${rowCount.toLocaleString()}.`
        : range.from > range.to
          ? "The first row must come before the last row."
          : null;
  const cardCount = someRows ? (rangeError ? 0 : range.to - range.from + 1) : rowCount;
  const describeRow = (number) => {
    const record = rows?.[number - 1];
    const value = record && labelColumn ? cellText(record, labelColumn) : "";
    return value ? `row ${number.toLocaleString()} (${value})` : `row ${number.toLocaleString()}`;
  };
  const error = rangeError || layout.error;
  const pages = error ? 0 : Math.ceil(cardCount / layout.perPage) * (twoSided && !layout.pair ? 2 : 1);
  const limit = (value) => Math.max(0, Math.min(200, value));

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4"
      style={{ background: "rgba(38,37,35,.35)", backdropFilter: "blur(4px)" }}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          onCancel();
        }
      }}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="print-title"
        className="flex max-h-[94vh] w-full max-w-3xl flex-col overflow-hidden rounded-t-3xl outline-none sm:rounded-3xl"
        style={{ background: "var(--surface)", border: "1px solid var(--border)", boxShadow: "var(--shadow-lg)" }}
      >
        <div className="flex items-start justify-between gap-4 px-6 pb-4 pt-6">
          <div>
            <h2 id="print-title" className="flex items-center gap-2 text-xl font-bold" style={{ color: "var(--heading)" }}>
              <Printer size={20} color="var(--primary)" />
              Print settings
            </h2>
            <p className="mt-1 text-sm" style={{ color: "var(--muted)" }}>
              {cardCount.toLocaleString()} {twoSided ? "two-sided cards" : "cards"} ·{" "}
              {round(card.widthMm)} × {round(card.heightMm)} mm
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

        <div className="grid flex-1 gap-6 overflow-y-auto px-6 pb-6 md:grid-cols-[1fr_260px]">
          <div className="space-y-4">
            <Segmented
              label="Cards to make"
              value={range.mode}
              onChange={(mode) => setRange((previous) => ({ ...previous, mode }))}
              options={[
                { value: "all", label: `All ${rowCount.toLocaleString()} rows` },
                { value: "some", label: "Choose rows" },
              ]}
            />
            {someRows && (
              <div>
                <div className="grid grid-cols-2 gap-3">
                  <NumberField
                    label="From row"
                    unit={`of ${rowCount.toLocaleString()}`}
                    step={1}
                    digits={0}
                    min={1}
                    max={rowCount}
                    value={range.from}
                    onChange={(value) => setRange((previous) => ({ ...previous, from: Math.round(value) }))}
                  />
                  <NumberField
                    label="To row"
                    unit={`of ${rowCount.toLocaleString()}`}
                    step={1}
                    digits={0}
                    min={1}
                    max={rowCount}
                    value={range.to}
                    onChange={(value) => setRange((previous) => ({ ...previous, to: Math.round(value) }))}
                  />
                </div>
                {!rangeError && (
                  <p className="mt-2 text-xs leading-relaxed" style={{ color: "var(--muted)" }}>
                    From {describeRow(range.from)} to {describeRow(range.to)}. Row 1 is the first row under the
                    column names. Files keep their row numbers, so you can make the rest later.
                  </p>
                )}
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <SelectField
                label="Paper"
                value={settings.pageSize}
                onChange={(value) => update({ pageSize: value })}
              >
                {Object.entries(PAGE_SIZES).map(([key, size]) => (
                  <option key={key} value={key}>
                    {key === "custom" ? size.label : `${size.label} (${size.width} × ${size.height} mm)`}
                  </option>
                ))}
              </SelectField>
              <Segmented
                label="Orientation"
                value={settings.orientation}
                onChange={(value) => update({ orientation: value })}
                options={[
                  { value: "portrait", label: "Portrait" },
                  { value: "landscape", label: "Landscape" },
                ]}
              />
            </div>

            {settings.pageSize === "custom" && (
              <div className="grid grid-cols-2 gap-3">
                <NumberField
                  label="Paper width"
                  unit="mm"
                  step={1}
                  min={20}
                  max={2000}
                  value={settings.customWidth}
                  onChange={(value) => update({ customWidth: value })}
                />
                <NumberField
                  label="Paper height"
                  unit="mm"
                  step={1}
                  min={20}
                  max={2000}
                  value={settings.customHeight}
                  onChange={(value) => update({ customHeight: value })}
                />
              </div>
            )}

            <div className="grid grid-cols-3 gap-3">
              <NumberField
                label="Page margin"
                unit="mm"
                step={0.5}
                min={0}
                max={200}
                value={settings.margin}
                onChange={(value) => update({ margin: limit(value) })}
              />
              <NumberField
                label="Column gap"
                unit="mm"
                step={0.5}
                min={0}
                max={200}
                value={settings.gapX}
                onChange={(value) => update({ gapX: limit(value) })}
              />
              <NumberField
                label="Row gap"
                unit="mm"
                step={0.5}
                min={0}
                max={200}
                value={settings.gapY}
                onChange={(value) => update({ gapY: limit(value) })}
              />
            </div>

            <Segmented
              label="Cards per page"
              value={settings.fit}
              onChange={(value) =>
                update(
                  value === "custom" && !layout.error
                    ? { fit: value, columns: settings.columns || layout.columns, rows: settings.rows || layout.rows }
                    : { fit: value }
                )
              }
              options={[
                { value: "auto", label: "As many as fit" },
                { value: "custom", label: "Choose" },
              ]}
            />

            {settings.fit === "custom" && (
              <div className="grid grid-cols-2 gap-3">
                <NumberField
                  label={`Across (max ${layout.maxColumns})`}
                  unit="cards"
                  step={1}
                  digits={0}
                  min={1}
                  max={100}
                  value={settings.columns || 1}
                  onChange={(value) => update({ columns: Math.round(value) })}
                />
                <NumberField
                  label={`Down (max ${layout.maxRows})`}
                  unit="cards"
                  step={1}
                  digits={0}
                  min={1}
                  max={100}
                  value={settings.rows || 1}
                  onChange={(value) => update({ rows: Math.round(value) })}
                />
              </div>
            )}

            {twoSided && (
              <Segmented
                label="Back of each card"
                value={settings.backLayout}
                onChange={(value) => update({ backLayout: value })}
                options={[
                  { value: "pair", label: "Next to the front" },
                  { value: "duplex", label: "On the next page" },
                ]}
              />
            )}
            {twoSided && (
              <p className="-mt-2 text-xs leading-relaxed" style={{ color: "var(--muted)" }}>
                {settings.backLayout === "duplex"
                  ? "For double-sided printing: each page of fronts is followed by its backs, mirrored so they line up when the printer flips on the long edge."
                  : "Front and back are printed next to each other, for cutting out and laminating together."}
              </p>
            )}

            <div className="space-y-2">
              <label className="flex cursor-pointer items-center gap-3 text-sm" style={{ color: "var(--heading)" }}>
                <input
                  type="checkbox"
                  checked={settings.autoRotate}
                  onChange={(event) => update({ autoRotate: event.target.checked })}
                  className="h-5 w-5"
                  style={{ accentColor: "var(--primary)" }}
                />
                Turn cards sideways when more fit
              </label>
              <label className="flex cursor-pointer items-center gap-3 text-sm" style={{ color: "var(--heading)" }}>
                <input
                  type="checkbox"
                  checked={settings.cutLines}
                  onChange={(event) => update({ cutLines: event.target.checked })}
                  className="h-5 w-5"
                  style={{ accentColor: "var(--primary)" }}
                />
                Thin grey cut lines around each card
              </label>
            </div>

            <button
              type="button"
              onClick={() => setSettings({ ...DEFAULT_PRINT })}
              className="flex items-center gap-1.5 text-xs font-semibold"
              style={{ color: "var(--primary)" }}
            >
              <RotateCcw size={13} />
              Back to the standard settings
            </button>
          </div>

          <div className="space-y-3">
            <PagePreview layout={layout} card={card} twoSided={twoSided} />
            {error ? (
              <p
                role="alert"
                className="flex gap-2 rounded-2xl p-3 text-sm"
                style={{ background: "#FBEAE7", color: "#8A2F22" }}
              >
                <AlertTriangle size={18} className="shrink-0" />
                {error}
              </p>
            ) : (
              <p className="text-center text-sm" style={{ color: "var(--heading)" }}>
                <span className="font-semibold">{layout.perPage}</span> per page
                {layout.rotate ? ", turned sideways" : ""} ·{" "}
                <span className="font-semibold">{pages.toLocaleString()}</span>{" "}
                {pages === 1 ? "page" : "pages"}
              </p>
            )}
            <p className="text-center text-xs leading-relaxed" style={{ color: "var(--muted)" }}>
              Each card is also saved as its own JPEG: {pixels.width} × {pixels.height} px at{" "}
              {pixels.dpi} DPI, which opens at exactly {round(card.widthMm)} × {round(card.heightMm)} mm.
            </p>
          </div>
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
            disabled={Boolean(error)}
            onClick={() => onGenerate(settings, someRows ? { from: range.from, to: range.to } : null)}
            className="flex items-center justify-center gap-2 rounded-2xl px-6 py-3 text-sm font-semibold text-white transition disabled:cursor-not-allowed disabled:opacity-50"
            style={{ background: "var(--primary)", boxShadow: "var(--shadow-md)" }}
          >
            <Sparkles size={16} />
            Generate {cardCount.toLocaleString()} {cardCount === 1 ? "card" : "cards"}
          </button>
        </div>
      </div>
    </div>
  );
}
