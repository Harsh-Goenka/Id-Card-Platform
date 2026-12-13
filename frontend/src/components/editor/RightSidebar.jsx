import { useState } from "react";
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  Copy,
  Italic,
  Trash2,
  Underline,
} from "lucide-react";

import { useEditor } from "../../context/EditorContext";
import { useProjectAssets } from "../../context/ProjectAssetsContext";
import { cellText, resolveText } from "../../lib/render/cardRenderer";
import { BUNDLED_FONTS, SYSTEM_FONTS } from "../../lib/render/fonts";

/* ---------- Unit conversion (stored values are card pixels) ---------- */

const unitLabel = (unit) => (unit === "inch" ? "in" : "mm");

const toUnit = (px, card) =>
  card.unit === "inch" ? px / card.dpi : (px * 25.4) / card.dpi;

const fromUnit = (value, card) =>
  card.unit === "inch" ? value * card.dpi : (value * card.dpi) / 25.4;

const toPt = (px, card) => (px * 72) / card.dpi;
const fromPt = (pt, card) => (pt * card.dpi) / 72;

const round = (value, digits) => {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
};

/* ---------- Building blocks ---------- */

const inputStyle = {
  border: "1px solid var(--border)",
  background: "white",
  color: "var(--heading)",
};

function Section({ title, children, hint }) {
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
function NumberField({ label, value, unit, step = 0.1, min, max, digits = 1, onChange }) {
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
        style={{ ...inputStyle, "--tw-ring-color": "var(--primary)" }}
      >
        <input
          type="number"
          inputMode="decimal"
          step={step}
          min={min}
          max={max}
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

function SelectField({ label, value, onChange, children }) {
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

function Segmented({ label, options, value, onChange }) {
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
              className="flex items-center justify-center rounded-lg py-2 text-xs font-medium transition-colors"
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

const TEXT_MODES = [
  { value: "normal", label: "Single line", title: "One line; text past the edge is cut off" },
  { value: "fit", label: "Shrink to fit", title: "Font gets smaller so long values fit the box width" },
  { value: "wrap", label: "Wrap", title: "Long text continues on the next line" },
];

const TEXT_MODE_HINT = {
  normal: "Text stays on one line at the chosen size. Anything wider than the box is cut off.",
  fit: "Long values are shrunk until they fit the box width, never below 6 px. Best for names.",
  wrap: "Long text continues on new lines. Make the box tall enough for the longest value.",
};

const FIT_HINT = {
  cover: "Fills the whole box; edges of the photo may be trimmed.",
  contain: "Shows the whole photo; may leave empty space at the sides.",
  stretch: "Fills the box exactly; the photo may look squashed.",
};

/* ---------- Panel ---------- */

export default function RightSidebar() {
  const {
    project,
    objects,
    selectedObjectId,
    updateObject,
    deleteSelectedObject,
    duplicateSelectedObject,
  } = useEditor();
  const { meta, previewRecord, photoMatch } = useProjectAssets();

  const object = objects.find((item) => item.id === selectedObjectId);
  const card = project.card;
  const unit = unitLabel(card.unit);
  const headers = meta?.excel?.headers?.length ? meta.excel.headers : project.excel?.headers || [];

  if (!object) {
    return (
      <aside
        className="editor-panel w-full shrink-0 overflow-y-auto lg:w-80"
        style={{ background: "var(--surface)", borderLeft: "1px solid var(--border)" }}
      >
        <div className="space-y-4 p-6">
          <div>
            <h2 className="text-lg font-semibold" style={{ color: "var(--heading)" }}>
              Properties
            </h2>
            <p className="mt-1 text-sm" style={{ color: "var(--muted)" }}>
              Select a box on the card to edit it.
            </p>
          </div>
          <Section title="Card">
            <dl className="space-y-2 text-sm" style={{ color: "var(--heading)" }}>
              <div className="flex justify-between">
                <dt style={{ color: "var(--muted)" }}>Size</dt>
                <dd>
                  {card.width} × {card.height} {unit}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt style={{ color: "var(--muted)" }}>Print resolution</dt>
                <dd>{card.dpi} DPI</dd>
              </div>
              <div className="flex justify-between">
                <dt style={{ color: "var(--muted)" }}>Boxes</dt>
                <dd>{objects.length}</dd>
              </div>
            </dl>
          </Section>
          <Section title="Tips">
            <ul className="space-y-2 text-xs leading-relaxed" style={{ color: "var(--muted)" }}>
              <li>Drag a box to move it; drag its handles to resize or rotate.</li>
              <li>Arrow keys nudge the selected box. Hold Shift to move further.</li>
              <li>Ctrl+D duplicates; Delete removes it.</li>
            </ul>
          </Section>
        </div>
      </aside>
    );
  }

  const set = (updates) => updateObject(object.id, updates);
  const setLength = (field) => (value) => set({ [field]: Math.round(fromUnit(value, card)) });
  const isText = object.type === "text";
  const previewValue = isText
    ? resolveText(object, previewRecord)
    : cellText(previewRecord, object.binding);

  return (
    <aside
      className="editor-panel w-full shrink-0 overflow-y-auto lg:w-80"
      style={{ background: "var(--surface)", borderLeft: "1px solid var(--border)" }}
    >
      <div
        className="sticky top-0 z-10 flex items-center justify-between px-6 py-4"
        style={{ background: "var(--surface)", borderBottom: "1px solid var(--border)" }}
      >
        <div>
          <h2 className="text-lg font-semibold" style={{ color: "var(--heading)" }}>
            {isText ? "Text box" : "Photo box"}
          </h2>
          <p className="text-xs" style={{ color: "var(--muted)" }}>
            Sizes in {unit === "mm" ? "millimetres" : "inches"}, as printed.
          </p>
        </div>
        <div className="flex gap-1">
          <button
            type="button"
            onClick={duplicateSelectedObject}
            aria-label="Duplicate box"
            title="Duplicate (Ctrl+D)"
            className="flex h-9 w-9 items-center justify-center rounded-xl transition-colors hover:bg-black/5"
            style={{ color: "var(--heading)" }}
          >
            <Copy size={16} />
          </button>
          <button
            type="button"
            onClick={deleteSelectedObject}
            aria-label="Delete box"
            title="Delete (Delete key)"
            className="flex h-9 w-9 items-center justify-center rounded-xl transition-colors hover:bg-red-50"
            style={{ color: "#A23B2C" }}
          >
            <Trash2 size={16} />
          </button>
        </div>
      </div>

      <div className="space-y-4 p-6" key={object.id}>
        {/* Content */}
        <Section
          title={isText ? "Content" : "Photo"}
          hint={
            isText
              ? headers.length === 0
                ? "Add a spreadsheet (left panel) to fill this box from a column."
                : null
              : "Each card uses the photo whose file name matches this column, e.g. NIT23007.jpg for NIT23007."
          }
        >
          <div className="space-y-3">
            <SelectField
              label={isText ? "Fill from column" : "Match photos by column"}
              value={object.binding || ""}
              onChange={(value) => set({ binding: value })}
            >
              <option value="">{isText ? "None (use fixed text)" : "Not linked"}</option>
              {headers.map((header) => (
                <option key={header} value={header}>
                  {header}
                </option>
              ))}
              {object.binding && !headers.includes(object.binding) && (
                <option value={object.binding}>{object.binding} (not in spreadsheet)</option>
              )}
            </SelectField>

            {isText && !object.binding && (
              <label className="block">
                <span className="mb-1 block text-xs font-medium" style={{ color: "var(--heading)" }}>
                  Fixed text
                </span>
                <textarea
                  rows={2}
                  value={object.staticText || ""}
                  onChange={(event) => set({ staticText: event.target.value })}
                  placeholder="e.g. Valid till {Valid Till}"
                  className="w-full resize-y rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2"
                  style={{ ...inputStyle, "--tw-ring-color": "var(--primary)" }}
                />
                <span className="mt-1 block text-xs" style={{ color: "var(--muted)" }}>
                  Same on every card. Type {"{Column name}"} to insert a value.
                </span>
              </label>
            )}

            {!isText && (
              <SelectField
                label="Photo fit"
                value={object.fitMode || "cover"}
                onChange={(value) => set({ fitMode: value })}
              >
                <option value="cover">Fill box (crop edges)</option>
                <option value="contain">Show whole photo</option>
                <option value="stretch">Stretch to box</option>
              </SelectField>
            )}

            {!isText && (
              <p className="text-xs" style={{ color: "var(--muted)" }}>
                {FIT_HINT[object.fitMode || "cover"]}
              </p>
            )}

            {previewRecord && (object.binding || object.staticText) && (
              <div
                className="rounded-xl px-3 py-2 text-xs"
                style={{ background: "rgba(89,99,87,.08)", color: "var(--heading)" }}
              >
                <span style={{ color: "var(--muted)" }}>Preview row: </span>
                <span className="font-semibold">{previewValue || "(empty)"}</span>
              </div>
            )}

            {!isText && photoMatch && photoMatch.matched < photoMatch.total && (
              <p className="rounded-xl px-3 py-2 text-xs" style={{ background: "#FBF1E4", color: "#7A4B12" }}>
                {photoMatch.total - photoMatch.matched} of {photoMatch.total} rows have no matching
                photo (e.g. {photoMatch.examples.join(", ")}). Those cards are generated without a photo.
              </p>
            )}
          </div>
        </Section>

        {/* Typography */}
        {isText && (
          <Section title="Text style" hint={TEXT_MODE_HINT[object.textMode || "normal"]}>
            <div className="space-y-3">
              <SelectField
                label="Font"
                value={object.fontFamily || "Arial"}
                onChange={(value) => set({ fontFamily: value })}
              >
                <optgroup label="Included with CardEngine">
                  {BUNDLED_FONTS.map((font) => (
                    <option key={font.family} value={font.family}>
                      {font.family} · {font.note}
                    </option>
                  ))}
                </optgroup>
                <optgroup label="Standard fonts">
                  {SYSTEM_FONTS.map((family) => (
                    <option key={family} value={family}>
                      {family}
                    </option>
                  ))}
                </optgroup>
              </SelectField>

              <div className="grid grid-cols-2 gap-3">
                <NumberField
                  label="Size"
                  unit="pt"
                  step={0.5}
                  min={1}
                  max={200}
                  value={toPt(object.fontSize, card)}
                  onChange={(pt) => set({ fontSize: Math.max(4, Math.round(fromPt(pt, card))) })}
                />
                <label className="block">
                  <span className="mb-1 block text-xs font-medium" style={{ color: "var(--heading)" }}>
                    Colour
                  </span>
                  <span className="flex items-center gap-2 rounded-xl px-2 py-1.5" style={inputStyle}>
                    <input
                      type="color"
                      aria-label="Text colour"
                      value={object.color || "#000000"}
                      onChange={(event) => set({ color: event.target.value })}
                      className="h-7 w-8 cursor-pointer rounded border-0 bg-transparent p-0"
                    />
                    <span className="text-xs uppercase" style={{ color: "var(--muted)" }}>
                      {object.color || "#000000"}
                    </span>
                  </span>
                </label>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <span className="mb-1 block text-xs font-medium" style={{ color: "var(--heading)" }}>
                    Style
                  </span>
                  <div className="grid grid-cols-3 gap-1 rounded-xl p-1" style={{ background: "rgba(198,185,167,.14)" }}>
                    {[
                      { key: "bold", icon: Bold, label: "Bold" },
                      { key: "italic", icon: Italic, label: "Italic" },
                      { key: "underline", icon: Underline, label: "Underline" },
                    ].map(({ key, icon: Icon, label }) => (
                      <button
                        key={key}
                        type="button"
                        aria-pressed={Boolean(object[key])}
                        aria-label={label}
                        title={label}
                        onClick={() => set({ [key]: !object[key] })}
                        className="flex items-center justify-center rounded-lg py-2 transition-colors"
                        style={
                          object[key]
                            ? { background: "var(--primary)", color: "white" }
                            : { color: "var(--heading)" }
                        }
                      >
                        <Icon size={15} />
                      </button>
                    ))}
                  </div>
                </div>
                <Segmented
                  label="Align"
                  value={object.textAlign || "left"}
                  onChange={(value) => set({ textAlign: value })}
                  options={[
                    { value: "left", label: "Align left", icon: AlignLeft },
                    { value: "center", label: "Centre", icon: AlignCenter },
                    { value: "right", label: "Align right", icon: AlignRight },
                  ]}
                />
              </div>

              <SelectField
                label="Long text"
                value={object.textMode || "normal"}
                onChange={(value) => set({ textMode: value })}
              >
                {TEXT_MODES.map((mode) => (
                  <option key={mode.value} value={mode.value}>
                    {mode.label}
                  </option>
                ))}
              </SelectField>
            </div>
          </Section>
        )}

        {/* Geometry */}
        <Section title="Position and size" hint="Measured from the card's top-left corner.">
          <div className="grid grid-cols-2 gap-3">
            <NumberField label="X" unit={unit} value={toUnit(object.x, card)} onChange={setLength("x")} />
            <NumberField label="Y" unit={unit} value={toUnit(object.y, card)} onChange={setLength("y")} />
            <NumberField
              label="Width"
              unit={unit}
              min={1}
              value={toUnit(object.width, card)}
              onChange={(value) => set({ width: Math.max(12, Math.round(fromUnit(value, card))) })}
            />
            <NumberField
              label="Height"
              unit={unit}
              min={1}
              value={toUnit(object.height, card)}
              onChange={(value) => set({ height: Math.max(12, Math.round(fromUnit(value, card))) })}
            />
            <NumberField
              label="Rotation"
              unit="°"
              step={1}
              min={-360}
              max={360}
              digits={1}
              value={object.rotation || 0}
              onChange={(value) => set({ rotation: value })}
            />
          </div>
        </Section>
      </div>
    </aside>
  );
}
