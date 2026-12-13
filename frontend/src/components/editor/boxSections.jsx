/* eslint-disable react-refresh/only-export-components */
import { AlignCenter, AlignLeft, AlignRight, Bold, Italic, Plus, ScanLine, Trash2, Underline } from "lucide-react";

import { BARCODE_FORMATS, PHOTO_SHAPES } from "../../lib/render/cardRenderer";
import { BUNDLED_FONTS, SYSTEM_FONTS } from "../../lib/render/fonts";
import {
  ColorField,
  NumberField,
  Section,
  Segmented,
  SelectField,
  Toggle,
  exact,
  fromPt,
  fromUnit,
  inputStyle,
  toPt,
  toUnit,
} from "./panelFields";

const TEXT_MODES = [
  { value: "normal", label: "Single line" },
  { value: "fit", label: "Shrink to fit" },
  { value: "wrap", label: "Wrap" },
];

const TEXT_MODE_HINT = {
  normal: "Text stays on one line at the chosen size. Anything wider than the box is cut off.",
  fit: "Long values are shrunk until they fit the box width, never below 6 px. Best for names.",
  wrap: "Long text continues on new lines. Make the box tall enough for the longest value.",
};

function FontSelect({ value, onChange, label = "Font" }) {
  return (
    <SelectField label={label} value={value || "Arial"} onChange={onChange}>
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
  );
}

/* ---------- Text ---------- */

export function TextStyleSection({ object, card, set }) {
  return (
    <Section title="Text style" hint={TEXT_MODE_HINT[object.textMode || "normal"]}>
      <div className="space-y-3">
        <FontSelect value={object.fontFamily} onChange={(value) => set({ fontFamily: value })} />

        <div className="grid grid-cols-2 gap-3">
          <NumberField
            label="Size"
            unit="pt"
            step={0.5}
            digits={2}
            min={1}
            max={200}
            value={toPt(object.fontSize, card)}
            onChange={(pt) => set({ fontSize: Math.max(4, exact(fromPt(pt, card))) })}
          />
          <ColorField
            label="Colour"
            value={object.color || "#000000"}
            onChange={(value) => set({ color: value })}
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <span className="mb-1 block text-xs font-medium" style={{ color: "var(--heading)" }}>
              Style
            </span>
            <div
              className="grid grid-cols-3 gap-1 rounded-xl p-1"
              style={{ background: "rgba(198,185,167,.14)" }}
            >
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
                  className="flex min-h-9 items-center justify-center rounded-lg py-2 transition-colors"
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
  );
}

export function TextEffectsSection({ object, card, unit, set }) {
  // Effect sizes are stored in card pixels and shown in points, like font size.
  const pt = (field, { min = 0, max = 50, step = 0.5 } = {}) => ({
    unit: "pt",
    step,
    min,
    max,
    value: toPt(object[field] || 0, card),
    onChange: (value) => set({ [field]: Math.round(fromPt(value, card) * 10) / 10 }),
  });

  const percent = (field, fallback) => ({
    unit: "%",
    step: 5,
    min: 0,
    max: 100,
    digits: 0,
    value: Math.round((object[field] ?? fallback) * 100),
    onChange: (value) => set({ [field]: value / 100 }),
  });

  return (
    <Section title="Effects" hint="Effects look the same in the editor and on the printed card.">
      <div className="space-y-2">
        <Toggle
          label="Outline"
          description="A line around each letter"
          checked={object.strokeWidth > 0}
          onChange={(on) =>
            set({ strokeWidth: on ? Math.max(1, Math.round(object.fontSize * 0.06)) : 0 })
          }
        >
          <NumberField label="Thickness" {...pt("strokeWidth", { max: 20, step: 0.1 })} />
          <ColorField
            label="Colour"
            value={object.strokeColor || "#FFFFFF"}
            onChange={(value) => set({ strokeColor: value })}
          />
        </Toggle>

        <Toggle
          label="Shadow"
          description="Lifts the text off the background"
          checked={Boolean(object.shadow)}
          onChange={(on) => set({ shadow: on })}
        >
          <ColorField
            label="Colour"
            value={object.shadowColor || "#000000"}
            onChange={(value) => set({ shadowColor: value })}
          />
          <NumberField label="Strength" {...percent("shadowOpacity", 0.5)} />
          <NumberField label="Softness" {...pt("shadowBlur")} />
          <NumberField label="Move right" {...pt("shadowOffsetX", { min: -50 })} />
          <NumberField label="Move down" {...pt("shadowOffsetY", { min: -50 })} />
        </Toggle>

        <Toggle
          label="Glow"
          description="A soft halo of colour"
          checked={Boolean(object.glow)}
          onChange={(on) => set({ glow: on })}
        >
          <ColorField
            label="Colour"
            value={object.glowColor || "#FFFFFF"}
            onChange={(value) => set({ glowColor: value })}
          />
          <NumberField label="Size" {...pt("glowSize")} />
        </Toggle>

        <Toggle
          label="Reflection"
          description="A faded mirror image below"
          checked={Boolean(object.reflection)}
          onChange={(on) => set({ reflection: on })}
        >
          <NumberField label="Strength" {...percent("reflectionOpacity", 0.35)} />
          <NumberField
            label="Gap"
            unit={unit}
            step={unit === "mm" ? 0.1 : 0.005}
            digits={unit === "mm" ? 1 : 3}
            min={0}
            max={unit === "mm" ? 50 : 2}
            value={toUnit(object.reflectionGap || 0, card)}
            onChange={(value) => set({ reflectionGap: Math.max(0, fromUnit(value, card)) })}
          />
        </Toggle>
      </div>
    </Section>
  );
}

/* ---------- Photo ---------- */

/** Small outline drawings of each photo shape, for the shape buttons. */
const SHAPE_ICONS = {
  rect: <rect x="3" y="2" width="14" height="16" rx="1.5" />,
  ellipse: <ellipse cx="10" cy="10" rx="7" ry="8" />,
  hexagon: <path d="M10 2 17 6v8l-7 4-7-4V6Z" />,
  pentagon: <path d="M10 2 18 8l-3 10H5L2 8Z" />,
  octagon: <path d="M7 2h6l4 4v8l-4 4H7l-4-4V6Z" />,
  diamond: <path d="M10 2 18 10l-8 8-8-8Z" />,
  triangle: <path d="M10 2 18 18H2Z" />,
  star: <path d="m10 2 2.4 5.2 5.6.6-4.2 3.8 1.2 5.6L10 14.4l-5 2.8 1.2-5.6L2 7.8l5.6-.6Z" />,
  shield: <path d="M3 2h14v9c0 4-3.5 6-7 7-3.5-1-7-3-7-7Z" />,
};

const MAX_BORDERS = 3;

export function PhotoFrameSection({ object, card, unit, set }) {
  const shape = object.shape || "rect";
  const radiusMax = Math.min(object.width, object.height) / 2;
  const fine = unit === "mm" ? { step: 0.1, digits: 1 } : { step: 0.005, digits: 3 };
  const borders = [
    { width: object.borderWidth || 0, color: object.borderColor || "#FFFFFF" },
    ...(Array.isArray(object.extraBorders) ? object.extraBorders : []),
  ];

  // The first border is stored as borderWidth/borderColor, the rest in extraBorders.
  const saveBorders = (next) =>
    set({
      borderWidth: next[0]?.width || 0,
      borderColor: next[0]?.color || "#FFFFFF",
      extraBorders: next.slice(1),
    });

  const setBorder = (index, changes) =>
    saveBorders(borders.map((border, i) => (i === index ? { ...border, ...changes } : border)));

  const defaultWidth = fromUnit(unit === "mm" ? 0.5 : 0.02, card);
  // A colour not already used by another border.
  const nextColors = ["#C6B9A7", "#596357", "#262523", "#FFFFFF"];

  return (
    <Section
      title="Shape and borders"
      hint="The photo is trimmed to the shape. Borders are drawn inside the edge, the first one outermost."
    >
      <span className="mb-1 block text-xs font-medium" style={{ color: "var(--heading)" }}>
        Shape
      </span>
      <div role="radiogroup" aria-label="Photo shape" className="grid grid-cols-5 gap-1">
        {PHOTO_SHAPES.map((option) => {
          const active = shape === option.value;

          return (
            <button
              key={option.value}
              type="button"
              role="radio"
              aria-checked={active}
              aria-label={option.label}
              title={option.label}
              onClick={() => set({ shape: option.value })}
              className="flex h-10 items-center justify-center rounded-xl transition-colors"
              style={{
                background: active ? "var(--primary)" : "white",
                border: `1px solid ${active ? "var(--primary)" : "var(--border)"}`,
                color: active ? "white" : "var(--heading)",
              }}
            >
              <svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round">
                {SHAPE_ICONS[option.value]}
              </svg>
            </button>
          );
        })}
      </div>
      {shape === "ellipse" && (
        <button
          type="button"
          onClick={() => {
            const sizeNow = Math.min(object.width, object.height);
            set({ width: sizeNow, height: sizeNow });
          }}
          className="secondary-btn mt-2 rounded-xl px-3 py-2 text-xs font-semibold"
          style={{ color: "var(--heading)" }}
        >
          Make it a perfect circle
        </button>
      )}

      {shape !== "ellipse" && shape !== "shield" && (
        <div className="mt-4">
          <div className="grid grid-cols-2 gap-3">
            <NumberField
              label="Corner radius"
              unit={unit}
              {...fine}
              min={0}
              max={toUnit(radiusMax, card)}
              value={toUnit(Math.min(object.cornerRadius || 0, radiusMax), card)}
              onChange={(value) => set({ cornerRadius: Math.max(0, fromUnit(value, card)) })}
            />
            <div>
              <span className="mb-1 block text-xs font-medium" style={{ color: "var(--heading)" }}>
                Quick
              </span>
              <div className="grid grid-cols-2 gap-1">
                <button
                  type="button"
                  onClick={() => set({ cornerRadius: 0 })}
                  className="secondary-btn min-h-10 rounded-xl text-xs font-semibold"
                  style={{ color: "var(--heading)" }}
                >
                  Square
                </button>
                <button
                  type="button"
                  onClick={() => set({ cornerRadius: Math.ceil(radiusMax), roundCorners: undefined })}
                  className="secondary-btn min-h-10 rounded-xl text-xs font-semibold"
                  style={{ color: "var(--heading)" }}
                  title={shape === "rect" ? "A square box becomes a circle" : "Round the corners fully"}
                >
                  Round
                </button>
              </div>
            </div>
          </div>
          {shape === "rect" && (
            <CornerPicker
              value={object.roundCorners}
              disabled={!object.cornerRadius}
              onChange={(roundCorners) => set({ roundCorners })}
            />
          )}
        </div>
      )}

      <div className="mt-4 space-y-2">
        <span className="block text-xs font-medium" style={{ color: "var(--heading)" }}>
          Borders
        </span>
        {borders.map((border, index) => (
          <div key={index} className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-end gap-2">
            <NumberField
              label={`${index === 0 ? "Outer" : index === 1 ? "Middle" : "Inner"} width`}
              unit={unit}
              {...fine}
              min={0}
              max={toUnit(radiusMax, card)}
              value={toUnit(border.width || 0, card)}
              onChange={(value) => setBorder(index, { width: Math.max(0, fromUnit(value, card)) })}
            />
            <ColorField
              label="Colour"
              compact
              value={border.color}
              onChange={(color) => setBorder(index, { color })}
            />
            <button
              type="button"
              aria-label="Remove this border"
              title="Remove this border"
              onClick={() =>
                saveBorders(
                  borders.length === 1 ? [{ width: 0, color: border.color }] : borders.filter((_, i) => i !== index)
                )
              }
              className="flex h-10 w-10 items-center justify-center rounded-xl hover:bg-red-50"
              style={{ color: "#A23B2C" }}
            >
              <Trash2 size={15} />
            </button>
          </div>
        ))}
        {borders.length < MAX_BORDERS && (
          <button
            type="button"
            onClick={() =>
              saveBorders([
                ...(borders[0].width > 0 ? borders : []),
                {
                  width: defaultWidth,
                  color:
                    nextColors.find(
                      (color) => !borders.some((border) => border.width > 0 && border.color.toUpperCase() === color)
                    ) || "#262523",
                },
              ])
            }
            className="secondary-btn flex w-full items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-semibold"
            style={{ color: "var(--heading)" }}
          >
            <Plus size={14} />
            {borders[0].width > 0 ? "Add another border" : "Add a border"}
          </button>
        )}
      </div>
    </Section>
  );
}

const CORNERS = [
  { label: "Top left", radius: "rounded-tl-[10px]" },
  { label: "Top right", radius: "rounded-tr-[10px]" },
  { label: "Bottom right", radius: "rounded-br-[10px]" },
  { label: "Bottom left", radius: "rounded-bl-[10px]" },
];

const CORNER_PRESETS = [
  { label: "All", value: [true, true, true, true] },
  { label: "Top", value: [true, true, false, false] },
  { label: "Bottom", value: [false, false, true, true] },
  { label: "Left", value: [true, false, false, true] },
  { label: "Right", value: [false, true, true, false] },
  { label: "Diagonal", value: [true, false, true, false] },
];

/** Chooses which corners get the corner radius. */
function CornerPicker({ value, disabled, onChange }) {
  const corners = Array.isArray(value) && value.length === 4 ? value : [true, true, true, true];
  // Grid order: top-left, top-right, bottom-left, bottom-right.
  const order = [0, 1, 3, 2];

  return (
    <div className="mt-3" style={{ opacity: disabled ? 0.5 : 1 }}>
      <span className="mb-1 block text-xs font-medium" style={{ color: "var(--heading)" }}>
        Rounded corners {disabled && <span style={{ color: "var(--muted)" }}>(set a corner radius first)</span>}
      </span>
      <div className="flex items-start gap-3">
        <div className="grid shrink-0 grid-cols-2 gap-1">
          {order.map((index) => {
            const on = corners[index];

            return (
              <button
                key={index}
                type="button"
                disabled={disabled}
                aria-pressed={on}
                aria-label={`${CORNERS[index].label} corner`}
                title={`${CORNERS[index].label}: ${on ? "rounded" : "square"}`}
                onClick={() => onChange(corners.map((item, i) => (i === index ? !item : item)))}
                className={`h-9 w-9 border-2 ${on ? CORNERS[index].radius : ""}`}
                style={{
                  borderColor: on ? "var(--primary)" : "var(--border)",
                  background: on ? "rgba(89,99,87,.12)" : "white",
                }}
              />
            );
          })}
        </div>
        <div className="flex flex-wrap gap-1">
          {CORNER_PRESETS.map((preset) => {
            const active = preset.value.every((item, i) => item === corners[i]);

            return (
              <button
                key={preset.label}
                type="button"
                disabled={disabled}
                onClick={() => onChange(preset.value)}
                className="rounded-full px-2.5 py-1 text-xs font-medium"
                style={
                  active
                    ? { background: "var(--primary)", color: "white" }
                    : { background: "white", color: "var(--heading)", border: "1px solid var(--border)" }
                }
              >
                {preset.label}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/* ---------- Barcode ---------- */

export const formatFor = (object) =>
  BARCODE_FORMATS.find((item) => item.value === object.format) || BARCODE_FORMATS[0];

export function BarcodeTypeSection({ object, set }) {
  const format = formatFor(object);

  return (
    <Section title="Code type" hint={format.note}>
      <SelectField
        label="Format"
        value={format.value}
        onChange={(value) => {
          const next = BARCODE_FORMATS.find((item) => item.value === value);
          const updates = { format: value };

          // Reshape the box when switching between square codes and bars.
          if (next && next.linear !== format.linear) {
            const shortSide = Math.min(object.width, object.height);
            updates.width = format.linear ? shortSide : Math.round(shortSide * 2.4);
            updates.height = format.linear ? shortSide : Math.round(shortSide * 0.7);
          }

          set(updates);
        }}
      >
        {BARCODE_FORMATS.map((item) => (
          <option key={item.value} value={item.value}>
            {item.label}
          </option>
        ))}
      </SelectField>
    </Section>
  );
}

export function BarcodeLookSection({ object, card, set }) {
  const format = formatFor(object);

  return (
    <Section
      title="Look"
      hint="Dark code on a light background scans best. Test it by scanning the editor preview with a phone."
    >
      <div className="grid grid-cols-2 gap-3">
        <ColorField
          label="Code colour"
          value={object.color || "#000000"}
          onChange={(value) => set({ color: value })}
        />
        <label className="block">
          <span className="mb-1 block text-xs font-medium" style={{ color: "var(--heading)" }}>
            Background
          </span>
          <select
            value={object.backgroundColor ? "fill" : "none"}
            onChange={(event) =>
              set({ backgroundColor: event.target.value === "fill" ? "#FFFFFF" : "" })
            }
            className="w-full rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2"
            style={{ ...inputStyle, "--tw-ring-color": "var(--primary)" }}
          >
            <option value="fill">Colour + margin</option>
            <option value="none">None</option>
          </select>
        </label>
        {object.backgroundColor && (
          <ColorField
            label="Background colour"
            value={object.backgroundColor}
            onChange={(value) => set({ backgroundColor: value })}
          />
        )}
        {format.value === "qrcode" && (
          <SelectField
            label="Damage tolerance"
            value={object.errorLevel || "M"}
            onChange={(value) => set({ errorLevel: value })}
          >
            <option value="L">Low (7%)</option>
            <option value="M">Medium (15%)</option>
            <option value="Q">High (25%)</option>
            <option value="H">Highest (30%)</option>
          </SelectField>
        )}
      </div>

      {format.linear && (
        <div className="mt-3">
          <Toggle
            label="Show the value under the bars"
            checked={object.showText !== false}
            onChange={(on) => set({ showText: on })}
          >
            <NumberField
              label="Text size"
              unit="pt"
              step={0.5}
              digits={2}
              min={3}
              max={72}
              value={toPt(object.fontSize || 24, card)}
              onChange={(value) => set({ fontSize: Math.max(4, exact(fromPt(value, card))) })}
            />
            <FontSelect value={object.fontFamily || "Inter"} onChange={(value) => set({ fontFamily: value })} />
          </Toggle>
        </div>
      )}

      {format.value === "qrcode" && (
        <p className="mt-3 flex gap-2 text-xs leading-relaxed" style={{ color: "var(--muted)" }}>
          <ScanLine size={14} className="mt-0.5 shrink-0" />
          Higher tolerance keeps the code readable when scratched or partly covered, but makes it denser.
        </p>
      )}
    </Section>
  );
}

/** Ready-made QR contents, built from the spreadsheet's columns. */
export const QR_TEMPLATES = [
  {
    label: "Website link with the ID",
    text: (column) => `https://example.edu/verify?id={${column}}`,
  },
  {
    label: "Several details as text",
    text: (column, headers) =>
      headers
        .slice(0, 4)
        .map((header) => `${header}: {${header}}`)
        .join("\n") || `ID: {${column}}`,
  },
  {
    label: "Contact card (saves to phone contacts)",
    text: (column, headers) => {
      const name = headers.find((header) => /name/i.test(header)) || column;
      const phone = headers.find((header) => /phone|mobile|contact/i.test(header));
      const email = headers.find((header) => /mail/i.test(header));

      return [
        "BEGIN:VCARD",
        "VERSION:3.0",
        `FN:{${name}}`,
        phone ? `TEL:{${phone}}` : null,
        email ? `EMAIL:{${email}}` : null,
        `NOTE:ID {${column}}`,
        "END:VCARD",
      ]
        .filter(Boolean)
        .join("\n");
    },
  },
];
