import { useEffect, useMemo, useState } from "react";
import { Wand2, X } from "lucide-react";

import { useEditor } from "../../context/EditorContext";
import { useProjectAssets } from "../../context/ProjectAssetsContext";
import { analyseBackground, analyseColumns, buildAutoLayout } from "../../lib/layout/autoLayout";

/**
 * Asks which columns go on the card, then places the boxes automatically.
 * The result is ordinary boxes the user can edit like any other.
 */
export default function AutoLayoutDialog({ onClose }) {
  const { objects, placeObjects, activeSide, twoSided } = useEditor();
  const { meta, backgrounds, cardPixels } = useProjectAssets();
  const side = twoSided ? activeSide : "front";

  const headers = useMemo(() => meta?.excel?.headers || [], [meta]);
  const rows = useMemo(() => meta?.excel?.rows || [], [meta]);
  const analysis = useMemo(
    () => analyseColumns(headers, rows, new Set(meta?.photos?.keys || [])),
    [headers, rows, meta]
  );

  const [nameColumn, setNameColumn] = useState(analysis.nameColumn || "");
  const [photoColumn, setPhotoColumn] = useState(analysis.photoColumn || "");
  const [checked, setChecked] = useState(
    () => new Set(analysis.columns.filter((column) => column.checked && column.role !== "name").map((c) => c.name))
  );
  const [labels, setLabels] = useState(true);
  const [code, setCode] = useState("none");
  const [codeColumn, setCodeColumn] = useState(analysis.idColumn || headers[0] || "");
  const onSide = objects.filter((object) => (object.side || "front") === side).length;
  const [replace, setReplace] = useState(onSide > 0);

  useEffect(() => {
    const onKey = (event) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const details = headers.filter((header) => checked.has(header) && header !== nameColumn);

  const apply = () => {
    const area = analyseBackground(backgrounds?.[side] || null);
    const boxes = buildAutoLayout(
      cardPixels,
      {
        nameColumn: nameColumn || null,
        photoColumn: photoColumn || null,
        details,
        labels,
        code,
        codeColumn,
      },
      area
    );
    placeObjects(boxes, { side, replace });
    onClose(boxes.length);
  };

  const toggle = (column) =>
    setChecked((previous) => {
      const next = new Set(previous);
      if (next.has(column)) next.delete(column);
      else next.add(column);
      return next;
    });

  const sampleOf = (column) => analysis.columns.find((item) => item.name === column)?.sample || "";

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4"
      style={{ background: "rgba(38,37,35,.35)", backdropFilter: "blur(4px)" }}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="auto-title"
        className="flex max-h-[92vh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl sm:rounded-3xl"
        style={{ background: "var(--surface)", border: "1px solid var(--border)", boxShadow: "var(--shadow-lg)" }}
      >
        <div className="flex items-start justify-between gap-4 px-6 pb-3 pt-6">
          <div>
            <h2 id="auto-title" className="flex items-center gap-2 text-xl font-bold" style={{ color: "var(--heading)" }}>
              <Wand2 size={20} color="var(--primary)" />
              Auto layout
            </h2>
            <p className="mt-1 text-sm" style={{ color: "var(--muted)" }}>
              Pick what goes on the {twoSided ? side : "card"}. Boxes are placed in the plain part of your
              background, and you can move or change them afterwards.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onClose()}
            aria-label="Close"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl hover:bg-black/5"
            style={{ color: "var(--heading)" }}
          >
            <X size={18} />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto px-6 pb-5">
          <div className="grid grid-cols-2 gap-3">
            <Picker label="Photo matched by" value={photoColumn} onChange={setPhotoColumn} headers={headers} none="No photo" />
            <Picker label="Name (large)" value={nameColumn} onChange={setNameColumn} headers={headers} none="No name line" />
          </div>
          {photoColumn && !meta?.photos?.keys?.length && (
            <p className="-mt-3 text-xs" style={{ color: "var(--muted)" }}>
              Photos aren&apos;t added yet. The photo box is placed now and fills in when you add them.
            </p>
          )}

          <div>
            <span className="mb-1.5 block text-xs font-medium" style={{ color: "var(--heading)" }}>
              Details to show ({details.length})
            </span>
            <div className="space-y-1.5">
              {headers
                .filter((header) => header !== nameColumn)
                .map((header) => (
                  <label
                    key={header}
                    className="flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2"
                    style={{
                      background: checked.has(header) ? "rgba(89,99,87,.08)" : "white",
                      border: `1px solid ${checked.has(header) ? "var(--primary)" : "var(--border)"}`,
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={checked.has(header)}
                      onChange={() => toggle(header)}
                      className="h-4 w-4 shrink-0"
                      style={{ accentColor: "var(--primary)" }}
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium" style={{ color: "var(--heading)" }}>
                        {header}
                      </span>
                      {sampleOf(header) && (
                        <span className="block truncate text-xs" style={{ color: "var(--muted)" }}>
                          e.g. {sampleOf(header)}
                        </span>
                      )}
                    </span>
                  </label>
                ))}
            </div>
          </div>

          <label className="flex cursor-pointer items-start gap-3 text-sm" style={{ color: "var(--heading)" }}>
            <input
              type="checkbox"
              checked={labels}
              onChange={(event) => setLabels(event.target.checked)}
              className="mt-0.5 h-4 w-4"
              style={{ accentColor: "var(--primary)" }}
            />
            <span>
              Print column names as labels
              <span className="block text-xs" style={{ color: "var(--muted)" }}>
                e.g. &quot;BATCH 2023 – 2027&quot;. Turn off if your background already has the labels printed.
              </span>
            </span>
          </label>

          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="mb-1 block text-xs font-medium" style={{ color: "var(--heading)" }}>
                Code
              </span>
              <select
                value={code}
                onChange={(event) => setCode(event.target.value)}
                className="w-full rounded-xl px-3 py-2.5 text-sm"
                style={{ border: "1px solid var(--border)", background: "white", color: "var(--heading)" }}
              >
                <option value="none">None</option>
                <option value="qrcode">QR code</option>
                <option value="code128">Barcode (Code 128)</option>
              </select>
            </label>
            {code !== "none" && (
              <Picker label="Code holds" value={codeColumn} onChange={setCodeColumn} headers={headers} />
            )}
          </div>

          {onSide > 0 && (
            <label className="flex cursor-pointer items-start gap-3 rounded-xl p-3 text-sm" style={{ background: "#FBF3E6", color: "#6B4A12" }}>
              <input
                type="checkbox"
                checked={replace}
                onChange={(event) => setReplace(event.target.checked)}
                className="mt-0.5 h-4 w-4"
                style={{ accentColor: "var(--primary)" }}
              />
              <span>
                Replace the {onSide} {onSide === 1 ? "box" : "boxes"} already on this {twoSided ? "side" : "card"}
                <span className="block text-xs opacity-80">Untick to add the new boxes on top of them instead.</span>
              </span>
            </label>
          )}
        </div>

        <div
          className="flex flex-col-reverse gap-2 px-6 py-4 sm:flex-row sm:justify-end"
          style={{ borderTop: "1px solid var(--border)" }}
        >
          <button
            type="button"
            onClick={() => onClose()}
            className="secondary-btn rounded-2xl px-5 py-3 text-sm font-semibold"
            style={{ color: "var(--heading)" }}
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!nameColumn && !photoColumn && details.length === 0 && code === "none"}
            onClick={apply}
            className="flex items-center justify-center gap-2 rounded-2xl px-6 py-3 text-sm font-semibold text-white disabled:opacity-50"
            style={{ background: "var(--primary)", boxShadow: "var(--shadow-md)" }}
          >
            <Wand2 size={16} />
            Lay out the card
          </button>
        </div>
      </div>
    </div>
  );
}

function Picker({ label, value, onChange, headers, none }) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-medium" style={{ color: "var(--heading)" }}>
        {label}
      </span>
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="w-full rounded-xl px-3 py-2.5 text-sm"
        style={{ border: "1px solid var(--border)", background: "white", color: "var(--heading)" }}
      >
        {none && <option value="">{none}</option>}
        {headers.map((header) => (
          <option key={header} value={header}>
            {header}
          </option>
        ))}
      </select>
    </label>
  );
}
