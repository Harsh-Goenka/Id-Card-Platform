import { useState } from "react";
import { toast } from "sonner";
import { Copy, Trash2 } from "lucide-react";

import { useEditor } from "../../context/EditorContext";
import { useProjectAssets } from "../../context/ProjectAssetsContext";
import { barcodeValue, cellText, resolveText } from "../../lib/render/cardRenderer";
import {
  NumberField,
  Section,
  Segmented,
  SelectField,
  fromUnit,
  inputStyle,
  toUnit,
  unitLabel,
} from "./panelFields";
import {
  BarcodeLookSection,
  BarcodeTypeSection,
  PhotoFrameSection,
  QR_TEMPLATES,
  TextEffectsSection,
  TextStyleSection,
  formatFor,
} from "./boxSections";

const FIT_HINT = {
  cover: "Fills the whole box; edges of the photo may be trimmed.",
  contain: "Shows the whole photo; may leave empty space at the sides.",
  stretch: "Fills the box exactly; the photo may look squashed.",
};

const TITLES = { text: "Text box", image: "Photo box" };

const panelClass = "editor-panel w-full shrink-0 overflow-y-auto lg:w-80";
const panelStyle = { background: "var(--surface)", borderLeft: "1px solid var(--border)" };

/* ---------- Nothing selected: card settings ---------- */

function CardPanel() {
  const { project, objects, twoSided, setSides } = useEditor();
  const [changing, setChanging] = useState(false);
  const card = project.card;
  const unit = unitLabel(card.unit);
  const backCount = objects.filter((item) => item.side === "back").length;

  const changeSides = async (value) => {
    if (changing || value === (twoSided ? "double" : "single")) {
      return;
    }

    if (value === "single" && backCount > 0) {
      toast.message(
        `The back's ${backCount} ${backCount === 1 ? "box is" : "boxes are"} kept, but not printed while the card is front only.`
      );
    }

    setChanging(true);

    try {
      await setSides(value);
    } catch {
      toast.error("That change couldn't be saved. Check your connection and try again.");
    } finally {
      setChanging(false);
    }
  };

  return (
    <aside className={panelClass} style={panelStyle}>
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
          <div className="mt-4">
            <Segmented
              label="Printed sides"
              value={twoSided ? "double" : "single"}
              onChange={changeSides}
              options={[
                { value: "single", label: "Front only" },
                { value: "double", label: "Front and back" },
              ]}
            />
            <p className="mt-2 text-xs leading-relaxed" style={{ color: "var(--muted)" }}>
              {twoSided
                ? "Both sides use the same spreadsheet row. Click Front or Back above the card to choose where new boxes go."
                : "Turn on the back for cards with details on both sides."}
            </p>
          </div>
        </Section>
        <Section title="Tips">
          <ul className="space-y-2 text-xs leading-relaxed" style={{ color: "var(--muted)" }}>
            <li>Drag a box to move it; drag its handles to resize or rotate.</li>
            <li>Arrow keys nudge the selected box. Hold Shift to move further.</li>
            <li>
              Ctrl+C and Ctrl+V copy a box, also from front to back. Ctrl+D duplicates; Delete
              removes it.
            </li>
          </ul>
        </Section>
      </div>
    </aside>
  );
}

/* ---------- Content: what fills the box ---------- */

function ContentSection({ object, headers, set }) {
  const { previewRecord, photoMatch } = useProjectAssets();
  const isPhoto = object.type === "image";
  const isCode = object.type === "barcode";
  const square = isCode && !formatFor(object).linear;

  const previewValue =
    object.type === "text"
      ? resolveText(object, previewRecord)
      : isCode
        ? barcodeValue(object, previewRecord)
        : cellText(previewRecord, object.binding);

  return (
    <Section
      title={isPhoto ? "Photo" : "Content"}
      hint={
        isPhoto
          ? "Each card uses the photo whose file name matches this column, e.g. NIT23007.jpg for NIT23007."
          : headers.length === 0
            ? "Add a spreadsheet (left panel) to fill this box from a column."
            : null
      }
    >
      <div className="space-y-3">
        <SelectField
          label={isPhoto ? "Match photos by column" : isCode ? "Encode column" : "Fill from column"}
          value={object.binding || ""}
          onChange={(value) => set({ binding: value })}
        >
          <option value="">{isPhoto ? "Not linked" : "None (use fixed text)"}</option>
          {headers.map((header) => (
            <option key={header} value={header}>
              {header}
            </option>
          ))}
          {object.binding && !headers.includes(object.binding) && (
            <option value={object.binding}>{object.binding} (not in spreadsheet)</option>
          )}
        </SelectField>

        {!isPhoto && !object.binding && (
          <label className="block">
            <span className="mb-1 block text-xs font-medium" style={{ color: "var(--heading)" }}>
              {isCode ? "Text to encode" : "Fixed text"}
            </span>
            <textarea
              rows={isCode ? 3 : 2}
              value={object.staticText || ""}
              onChange={(event) => set({ staticText: event.target.value })}
              placeholder={
                isCode ? "e.g. https://school.edu/id/{Student ID}" : "e.g. Valid till {Valid Till}"
              }
              className="w-full resize-y rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2"
              style={{ ...inputStyle, "--tw-ring-color": "var(--primary)" }}
            />
            <span className="mt-1 block text-xs" style={{ color: "var(--muted)" }}>
              Type {"{Column name}"} to insert a value from each row.
            </span>
          </label>
        )}

        {square && headers.length > 0 && (
          <SelectField
            label="Ready-made content"
            value=""
            onChange={(value) => {
              const template = QR_TEMPLATES[Number(value)];

              if (template) {
                set({ binding: "", staticText: template.text(headers[0], headers) });
              }
            }}
          >
            <option value="">Choose to fill in the text above…</option>
            {QR_TEMPLATES.map((template, index) => (
              <option key={template.label} value={index}>
                {template.label}
              </option>
            ))}
          </SelectField>
        )}

        {isPhoto && (
          <>
            <SelectField
              label="Photo fit"
              value={object.fitMode || "cover"}
              onChange={(value) => set({ fitMode: value })}
            >
              <option value="cover">Fill box (crop edges)</option>
              <option value="contain">Show whole photo</option>
              <option value="stretch">Stretch to box</option>
            </SelectField>
            <p className="text-xs" style={{ color: "var(--muted)" }}>
              {FIT_HINT[object.fitMode || "cover"]}
            </p>
          </>
        )}

        {previewRecord && (object.binding || object.staticText) && (
          <div
            className="break-words rounded-xl px-3 py-2 text-xs"
            style={{ background: "rgba(89,99,87,.08)", color: "var(--heading)" }}
          >
            <span style={{ color: "var(--muted)" }}>{isCode ? "Scans as: " : "Preview row: "}</span>
            <span className="whitespace-pre-wrap font-semibold">{previewValue || "(empty)"}</span>
          </div>
        )}

        {isPhoto && photoMatch && photoMatch.matched < photoMatch.total && (
          <p className="rounded-xl px-3 py-2 text-xs" style={{ background: "#FBF1E4", color: "#7A4B12" }}>
            {photoMatch.total - photoMatch.matched} of {photoMatch.total} rows have no matching photo
            (e.g. {photoMatch.examples.join(", ")}). Those cards are generated without a photo.
          </p>
        )}
      </div>
    </Section>
  );
}

/* ---------- Panel ---------- */

export default function RightSidebar() {
  const {
    project,
    objects,
    selectedObjectId,
    updateObject,
    deleteSelectedObject,
    duplicateSelectedObject,
    twoSided,
  } = useEditor();
  const { meta } = useProjectAssets();

  const object = objects.find((item) => item.id === selectedObjectId);

  if (!object) {
    return <CardPanel />;
  }

  const card = project.card;
  const unit = unitLabel(card.unit);
  const headers = meta?.excel?.headers?.length ? meta.excel.headers : project.excel?.headers || [];
  const set = (updates) => updateObject(object.id, updates);
  const setLength = (field) => (value) => set({ [field]: Math.round(fromUnit(value, card)) });
  const props = { object, card, unit, set };
  const title = object.type === "barcode" ? formatFor(object).label : TITLES[object.type];

  return (
    <aside className={panelClass} style={panelStyle}>
      <div
        className="sticky top-0 z-10 flex items-center justify-between px-6 py-4"
        style={{ background: "var(--surface)", borderBottom: "1px solid var(--border)" }}
      >
        <div>
          <h2 className="text-lg font-semibold" style={{ color: "var(--heading)" }}>
            {title}
            {twoSided && (
              <span className="ml-2 text-xs font-medium" style={{ color: "var(--muted)" }}>
                {object.side === "back" ? "Back" : "Front"}
              </span>
            )}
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
            className="flex h-10 w-10 items-center justify-center rounded-xl transition-colors hover:bg-black/5"
            style={{ color: "var(--heading)" }}
          >
            <Copy size={16} />
          </button>
          <button
            type="button"
            onClick={deleteSelectedObject}
            aria-label="Delete box"
            title="Delete (Delete key)"
            className="flex h-10 w-10 items-center justify-center rounded-xl transition-colors hover:bg-red-50"
            style={{ color: "#A23B2C" }}
          >
            <Trash2 size={16} />
          </button>
        </div>
      </div>

      <div className="space-y-4 p-6" key={object.id}>
        {object.type === "barcode" && <BarcodeTypeSection {...props} />}
        <ContentSection object={object} headers={headers} set={set} />
        {object.type === "image" && <PhotoFrameSection {...props} />}
        {object.type === "text" && <TextStyleSection {...props} />}
        {object.type === "text" && <TextEffectsSection {...props} />}
        {object.type === "barcode" && <BarcodeLookSection {...props} />}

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
