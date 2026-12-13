import { useRef, useState } from "react";
import { toast } from "sonner";
import {
  CheckCircle2,
  FileSpreadsheet,
  ImageIcon,
  LayoutTemplate,
  Loader2,
  QrCode,
  ShieldCheck,
  Type,
  UserSquare2,
  Wand2,
} from "lucide-react";

import SheetPickerDialog from "./SheetPickerDialog";
import AutoLayoutDialog from "./AutoLayoutDialog";
import { useEditor } from "../../context/EditorContext";
import { useProjectAssets } from "../../context/ProjectAssetsContext";
import {
  createBarcodeObject,
  createImageObject,
  createTextObject,
} from "../../utils/objectFactory";
import {
  PHOTOS_ACCEPT,
  SPREADSHEET_ACCEPT,
  SheetChoiceNeeded,
  TEMPLATE_ACCEPT,
} from "../../lib/assets/importAssets";

function AddButton({ icon: Icon, label, hint, onClick, tone }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full items-center gap-3 rounded-2xl px-4 py-3 text-left text-white transition-transform duration-200 hover:-translate-y-0.5 active:translate-y-0"
      style={{ background: tone, boxShadow: "var(--shadow-sm)" }}
    >
      <Icon size={18} />
      <span className="flex-1">
        <span className="block text-sm font-semibold">{label}</span>
        <span className="block text-xs opacity-80">{hint}</span>
      </span>
      <span aria-hidden="true" className="text-lg">
        +
      </span>
    </button>
  );
}

function FileRow({ icon: Icon, title, description, accept, multiple, loaded, detail, elsewhere, busy, onFiles, readOnly }) {
  const inputRef = useRef(null);

  return (
    <div
      className="rounded-2xl p-4"
      style={{ background: "white", border: "1px solid var(--border)" }}
    >
      <div className="flex items-start gap-3">
        <div
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
          style={{ background: "rgba(89,99,87,.10)" }}
        >
          <Icon size={18} color="var(--primary)" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-semibold" style={{ color: "var(--heading)" }}>
              {title}
            </h3>
            {loaded && <CheckCircle2 size={14} color="#4F7A63" aria-label="Added" />}
          </div>
          <p className="mt-0.5 break-words text-xs" style={{ color: loaded ? "var(--heading)" : "var(--muted)" }}>
            {busy ? busy : loaded ? detail : elsewhere ? elsewhere : description}
          </p>
        </div>
      </div>

      {!readOnly && (
        <>
          <button
            type="button"
            disabled={Boolean(busy)}
            onClick={() => inputRef.current?.click()}
            className="secondary-btn mt-3 flex w-full items-center justify-center gap-2 rounded-xl py-2 text-xs font-semibold disabled:cursor-wait disabled:opacity-60"
            style={{ color: "var(--heading)" }}
          >
            {busy && <Loader2 size={14} className="animate-spin" />}
            {busy ? "Reading…" : loaded ? "Replace file" : "Choose file"}
          </button>
          <input
            ref={inputRef}
            hidden
            type="file"
            accept={accept}
            multiple={multiple}
            onChange={(event) => {
              const files = Array.from(event.target.files || []);
              event.target.value = "";
              if (files.length) {
                onFiles(files);
              }
            }}
          />
        </>
      )}
    </div>
  );
}

export default function LeftSidebar() {
  const { project, addObject, twoSided, activeSide } = useEditor();
  const { status, meta, cardPixels, addSpreadsheet, addPhotos, addTemplate } = useProjectAssets();
  const [busy, setBusy] = useState({});
  // A workbook with several sheets waits here until the user picks one.
  const [sheetPick, setSheetPick] = useState(null);
  const [autoOpen, setAutoOpen] = useState(false);

  const run = async (key, message, task) => {
    setBusy((previous) => ({ ...previous, [key]: message }));

    try {
      await task((progress) =>
        setBusy((previous) => ({ ...previous, [key]: progress }))
      );
    } catch (error) {
      toast.error(error?.message || "That file couldn't be added. Try again.");
    } finally {
      setBusy((previous) => ({ ...previous, [key]: null }));
    }
  };

  const loadSpreadsheet = (file, choice) =>
    run("excel", "Reading spreadsheet…", async () => {
      try {
        const result = await addSpreadsheet(file, choice);
        toast.success(
          `${result.rowCount.toLocaleString()} rows and ${result.headers.length} columns added${
            result.sheet ? ` from ${result.sheet.startsWith("all ") ? result.sheet : `sheet "${result.sheet}"`}` : ""
          }`
        );
      } catch (error) {
        if (error instanceof SheetChoiceNeeded) {
          setSheetPick({ file, sheets: error.sheets, canCombine: error.canCombine });
          return;
        }

        throw error;
      }
    });

  const onSpreadsheet = ([file]) => loadSpreadsheet(file);

  const onPhotos = (files) =>
    run("photos", "Reading photos…", async (progress) => {
      const result = await addPhotos(files, (count) =>
        progress(`${count.toLocaleString()} photos read…`)
      );
      toast.success(`${result.count.toLocaleString()} photos added`);

      if (result.duplicates.length) {
        toast.warning(
          `${result.duplicates.length} photos had the same name as another and were skipped (e.g. ${result.duplicates[0]}).`
        );
      }
    });

  const onTemplate = (side) => ([file]) =>
    run(side, "Reading image…", async () => {
      const result = await addTemplate(side, file);
      toast.success(twoSided ? `${side === "front" ? "Front" : "Back"} background added` : "Card background added");

      if (result.warning) {
        toast.warning(result.warning, { duration: 9000 });
      }
    });

  const isSample = Boolean(project.isSample);
  const loading = status === "loading";
  const elsewhere = (uploaded, name) =>
    uploaded && !isSample
      ? `${name ? `"${name}" was` : "A file was"} added on another device. Add it again to use it here.`
      : null;

  return (
    <aside
      className="editor-panel w-full shrink-0 overflow-y-auto border-r lg:order-first lg:w-72"
      style={{ background: "var(--surface)", borderColor: "var(--border)" }}
    >
      <div className="space-y-6 p-6">
        <section>
          <h2 className="text-lg font-semibold" style={{ color: "var(--heading)" }}>
            Add to card
          </h2>
          <p className="mt-1 text-sm" style={{ color: "var(--muted)" }}>
            Then link each box to a column.
          </p>
          <div className="mt-4 space-y-2">
            <AddButton
              icon={Type}
              label="Text box"
              hint="Name, ID, course…"
              tone="var(--primary)"
              onClick={() => addObject(createTextObject(cardPixels))}
            />
            <AddButton
              icon={UserSquare2}
              label="Photo box"
              hint="Matched by file name"
              tone="#6E7F6A"
              onClick={() => addObject(createImageObject(cardPixels))}
            />
            <AddButton
              icon={QrCode}
              label="QR code or barcode"
              hint="Scans to a column's value"
              tone="#4E5A6B"
              onClick={() => addObject(createBarcodeObject(cardPixels))}
            />
          </div>
          <button
            type="button"
            disabled={!meta?.excel}
            onClick={() => setAutoOpen(true)}
            title={meta?.excel ? "Place the photo, name and details for you" : "Add a spreadsheet first"}
            className="mt-3 flex w-full items-center justify-center gap-2 rounded-2xl px-4 py-3 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50"
            style={{ border: "1.5px dashed var(--primary)", color: "var(--primary)", background: "rgba(89,99,87,.05)" }}
          >
            <Wand2 size={16} />
            Auto layout from spreadsheet
          </button>
          {twoSided && (
            <p className="mt-3 text-xs" style={{ color: "var(--muted)" }}>
              Adding to the{" "}
              <span className="font-semibold" style={{ color: "var(--heading)" }}>
                {activeSide === "back" ? "back" : "front"}
              </span>
              . Click Front or Back above the card to switch.
            </p>
          )}
        </section>

        <div className="h-px" style={{ background: "var(--border)" }} />

        <section>
          <h2 className="text-lg font-semibold" style={{ color: "var(--heading)" }}>
            Files
          </h2>

          <p
            className="mt-2 flex gap-2 rounded-xl p-3 text-xs leading-relaxed"
            style={{ background: "rgba(89,99,87,.08)", color: "var(--heading)" }}
          >
            <ShieldCheck size={16} className="shrink-0" color="var(--primary)" />
            <span>
              {isSample
                ? "Sample files are built in. Your own projects keep files on your device only."
                : "Your files stay on this device and are never uploaded. Only the card design is saved to your account."}
            </span>
          </p>

          {loading ? (
            <div className="mt-4 flex items-center gap-2 text-sm" style={{ color: "var(--muted)" }}>
              <Loader2 size={16} className="animate-spin" />
              {isSample ? "Loading sample files…" : "Loading files…"}
            </div>
          ) : status === "error" ? (
            <p className="mt-4 text-sm" style={{ color: "#A23B2C" }}>
              Files couldn&apos;t be loaded. Private browsing can block storage: open the site
              in a normal window and try again.
            </p>
          ) : (
            <div className="mt-4 space-y-3">
              <FileRow
                icon={FileSpreadsheet}
                title="Spreadsheet"
                description="Excel (.xlsx) or CSV. First row = column names, then one row per card."
                accept={SPREADSHEET_ACCEPT}
                loaded={Boolean(meta?.excel)}
                detail={
                  meta?.excel &&
                  `${meta.excel.name}${
                    meta.excel.sheet
                      ? meta.excel.sheet.startsWith("all ")
                        ? ` (${meta.excel.sheet})`
                        : ` · sheet "${meta.excel.sheet}"`
                      : ""
                  } · ${meta.excel.rows.length.toLocaleString()} rows, ${meta.excel.headers.length} columns`
                }
                elsewhere={elsewhere(project.excel?.uploaded, project.excel?.originalName)}
                busy={busy.excel}
                onFiles={onSpreadsheet}
                readOnly={isSample}
              />
              <FileRow
                icon={ImageIcon}
                title="Photos"
                description="A ZIP, or select the photos. Name each file after its row's ID, e.g. CE23007.jpg."
                accept={PHOTOS_ACCEPT}
                multiple
                loaded={Boolean(meta?.photos)}
                detail={meta?.photos && `${meta.photos.count.toLocaleString()} photos`}
                elsewhere={elsewhere(project.photos?.uploaded)}
                busy={busy.photos}
                onFiles={onPhotos}
                readOnly={isSample}
              />
              {(twoSided ? ["front", "back"] : ["front"]).map((side) => (
                <FileRow
                  key={side}
                  icon={LayoutTemplate}
                  title={
                    twoSided
                      ? side === "front"
                        ? "Front background"
                        : "Back background"
                      : "Card background"
                  }
                  description={`JPG or PNG of the blank ${twoSided ? side : "card"} design. Best size: ${cardPixels.width} × ${cardPixels.height} px.`}
                  accept={TEMPLATE_ACCEPT}
                  loaded={Boolean(meta?.template?.[side])}
                  detail={meta?.template?.[side]?.name}
                  elsewhere={elsewhere(
                    project.template?.[side]?.uploaded,
                    project.template?.[side]?.originalName
                  )}
                  busy={busy[side]}
                  onFiles={onTemplate(side)}
                  readOnly={isSample && side === "front"}
                />
              ))}
            </div>
          )}
        </section>
      </div>
      {autoOpen && (
        <AutoLayoutDialog
          onClose={(placed) => {
            setAutoOpen(false);
            if (placed) toast.success(`${placed} boxes placed. Drag or edit any of them.`);
          }}
        />
      )}
      {sheetPick && (
        <SheetPickerDialog
          fileName={sheetPick.file.name}
          sheets={sheetPick.sheets}
          canCombine={sheetPick.canCombine}
          onCancel={() => setSheetPick(null)}
          onChoose={(choice) => {
            const { file } = sheetPick;
            setSheetPick(null);
            loadSpreadsheet(file, choice);
          }}
        />
      )}
    </aside>
  );
}
