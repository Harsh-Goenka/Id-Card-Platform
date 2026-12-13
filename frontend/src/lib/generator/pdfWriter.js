/**
 * Streams a print-sheet PDF of JPEG cards.
 *
 * Each card's JPEG bytes are embedded as-is (no re-encoding) and written
 * out as soon as they arrive, so memory use stays flat however many cards
 * there are. Cards are laid out in a grid with thin cut lines, on the page
 * size, margins and spacing the user chose.
 *
 * Two-sided cards are printed either side by side (front and back next to
 * each other) or as duplex pages: a page of fronts, then a page of backs
 * mirrored left to right, so they line up when printed on both sides.
 */

const MM = 72 / 25.4;

export const PAGE_SIZES = {
  A4: { label: "A4", width: 210, height: 297 },
  A3: { label: "A3", width: 297, height: 420 },
  A5: { label: "A5", width: 148, height: 210 },
  Letter: { label: "US Letter", width: 215.9, height: 279.4 },
  Legal: { label: "US Legal", width: 215.9, height: 355.6 },
  custom: { label: "Custom size", width: 210, height: 297 },
};

/** The settings cards were always printed with. */
export const DEFAULT_PRINT = {
  pageSize: "A4",
  customWidth: 210,
  customHeight: 297,
  orientation: "portrait",
  margin: 5,
  gapX: 3, // between columns
  gapY: 3, // between rows
  autoRotate: true,
  fit: "auto", // "auto": as many as fit; "custom": columns × rows below
  columns: 0,
  rows: 0,
  cutLines: true,
  backLayout: "pair", // "pair": side by side; "duplex": back on the next page
};

const encoder = new TextEncoder();

export const pageSizeMm = (settings) => {
  const base =
    settings.pageSize === "custom"
      ? { width: Number(settings.customWidth) || 0, height: Number(settings.customHeight) || 0 }
      : PAGE_SIZES[settings.pageSize] || PAGE_SIZES.A4;

  const portrait = { width: Math.min(base.width, base.height), height: Math.max(base.width, base.height) };

  return settings.orientation === "landscape"
    ? { width: portrait.height, height: portrait.width }
    : portrait;
};

const fitCount = (space, size, gap) => Math.max(0, Math.floor((space + gap) / (size + gap) + 1e-9));

/**
 * Works out the grid for a card size and print settings.
 * card: { widthMm, heightMm }; sides: 1 or 2.
 * Returns the layout, or one with `error` when the cards can't fit.
 */
export const computePrintLayout = (card, settings = DEFAULT_PRINT, sides = 1) => {
  const page = pageSizeMm(settings);
  const margin = Math.max(0, Number(settings.margin) || 0);
  // Older saved settings had one spacing for both directions.
  const spacing = (value) => Math.max(0, Number(value ?? settings.gap) || 0);
  const gapX = spacing(settings.gapX);
  const gapY = spacing(settings.gapY);
  const pair = sides === 2 && settings.backLayout === "pair";
  // Space between a card's front and back when they are printed side by side.
  const gap = gapX;

  // A "unit" is one card, or a front and back side by side.
  const unitWidth = pair ? card.widthMm * 2 + gap : card.widthMm;
  const unitHeight = card.heightMm;

  const usableWidth = page.width - margin * 2;
  const usableHeight = page.height - margin * 2;

  const gridFor = (rotate) => {
    const slotWidth = rotate ? unitHeight : unitWidth;
    const slotHeight = rotate ? unitWidth : unitHeight;

    return {
      rotate,
      slotWidth,
      slotHeight,
      maxColumns: fitCount(usableWidth, slotWidth, gapX),
      maxRows: fitCount(usableHeight, slotHeight, gapY),
    };
  };

  const upright = gridFor(false);
  const turned = gridFor(true);
  const grid =
    settings.autoRotate &&
    turned.maxColumns * turned.maxRows > upright.maxColumns * upright.maxRows
      ? turned
      : upright;

  const base = {
    page,
    margin,
    gap,
    gapX,
    gapY,
    pair,
    unitWidth,
    unitHeight,
    ...grid,
  };

  if (usableWidth <= 0 || usableHeight <= 0) {
    return { ...base, error: "The margins are larger than the page." };
  }

  if (grid.maxColumns < 1 || grid.maxRows < 1) {
    return {
      ...base,
      error: pair
        ? "A front and back side by side don't fit on this page. Use a bigger page, smaller margins, or print backs on the next page."
        : "The card is bigger than the printable area of this page. Use a bigger page or smaller margins.",
    };
  }

  let columns = grid.maxColumns;
  let rows = grid.maxRows;

  if (settings.fit === "custom") {
    columns = Math.floor(Number(settings.columns) || 0);
    rows = Math.floor(Number(settings.rows) || 0);

    if (columns < 1 || rows < 1) {
      return { ...base, columns, rows, error: "Choose at least 1 column and 1 row." };
    }

    if (columns > grid.maxColumns || rows > grid.maxRows) {
      return {
        ...base,
        columns,
        rows,
        error: `At most ${grid.maxColumns} × ${grid.maxRows} fit on this page with these margins and spacing.`,
      };
    }
  }

  const blockWidth = columns * grid.slotWidth + (columns - 1) * gapX;
  const blockHeight = rows * grid.slotHeight + (rows - 1) * gapY;

  return {
    ...base,
    columns,
    rows,
    perPage: columns * rows,
    // Centre the grid on the page.
    left: (page.width - blockWidth) / 2,
    top: (page.height - blockHeight) / 2,
  };
};

const num = (value) => Number(value.toFixed(3)).toString();

export default class PdfWriter {
  /**
   * write(Uint8Array) receives the file bytes in order.
   * card: { widthMm, heightMm, pixelWidth, pixelHeight }
   * layout: from computePrintLayout; sides: 1 or 2.
   */
  constructor(write, card, layout, { sides = 1, cutLines = true } = {}) {
    this.write = write;
    this.card = card;
    this.layout = layout;
    this.sides = sides;
    this.cutLines = cutLines;
    this.offset = 0;
    this.offsets = [];
    this.nextId = 3; // 1: catalog, 2: page tree (written last)
    this.pageIds = [];
    this.units = []; // per card: [frontImageId, backImageId?]

    this.emit("%PDF-1.4\n%âãÏÓ\n");
    this.writeObject(1, "<< /Type /Catalog /Pages 2 0 R >>");
  }

  emit(data) {
    const bytes = typeof data === "string" ? encoder.encode(data) : data;
    this.write(bytes);
    this.offset += bytes.length;
  }

  writeObject(id, body) {
    this.offsets[id] = this.offset;
    this.emit(`${id} 0 obj\n${body}\nendobj\n`);
  }

  writeStream(id, dictionary, bytes) {
    this.offsets[id] = this.offset;
    this.emit(`${id} 0 obj\n<< ${dictionary} /Length ${bytes.length} >>\nstream\n`);
    this.emit(bytes);
    this.emit("\nendstream\nendobj\n");
  }

  writeImage(jpegBytes) {
    const id = this.nextId++;

    this.writeStream(
      id,
      `/Type /XObject /Subtype /Image /Width ${this.card.pixelWidth} /Height ${this.card.pixelHeight} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode`,
      jpegBytes
    );

    return id;
  }

  /** Adds one card: an array of baseline JPEGs, [front] or [front, back]. */
  addCard(images) {
    this.units.push(images.map((bytes) => this.writeImage(bytes)));

    if (this.units.length === this.layout.perPage) {
      this.flushPage();
    }
  }

  /**
   * Writes one page. items: [{ column, row, images: [{ id, dx }] }]
   * dx is the image's offset (mm) inside its slot, before rotation.
   */
  writePage(items, { cutLines, back = false }) {
    const { rotate, slotWidth, slotHeight, left, top, gapX, gapY, page } = this.layout;
    const cardWidth = this.card.widthMm * MM;
    const cardHeight = this.card.heightMm * MM;
    const commands = ["0.75 G 0.25 w"];
    const resources = [];

    items.forEach(({ column, row, images }) => {
      const x = (left + column * (slotWidth + gapX)) * MM;
      // PDF y runs upwards from the bottom of the page.
      const y = (page.height - top - (row + 1) * slotHeight - row * gapY) * MM;

      // Slot space: unturned unit, origin at its bottom-left corner. Turned
      // backs face the other way, so they read upright once the sheet is
      // flipped over.
      const slot = !rotate
        ? `1 0 0 1 ${num(x)} ${num(y)}`
        : back
          ? `0 -1 1 0 ${num(x)} ${num(y + slotHeight * MM)}`
          : `0 1 -1 0 ${num(x + slotWidth * MM)} ${num(y)}`;

      commands.push(`q ${slot} cm`);

      images.forEach(({ id, dx }) => {
        const name = `/I${resources.length}`;
        resources.push(`${name} ${id} 0 R`);

        // Image space is a unit square; the matrix scales it to the card.
        commands.push(`q ${num(cardWidth)} 0 0 ${num(cardHeight)} ${num(dx * MM)} 0 cm ${name} Do Q`);

        if (cutLines) {
          commands.push(`${num(dx * MM)} 0 ${num(cardWidth)} ${num(cardHeight)} re S`);
        }
      });

      commands.push("Q");
    });

    const content = encoder.encode(commands.join("\n"));
    const contentId = this.nextId++;
    const pageId = this.nextId++;

    this.writeStream(contentId, "", content);
    this.writeObject(
      pageId,
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${num(page.width * MM)} ${num(page.height * MM)}] /Resources << /XObject << ${resources.join(" ")} >> >> /Contents ${contentId} 0 R >>`
    );

    this.pageIds.push(pageId);
  }

  flushPage() {
    if (this.units.length === 0) {
      return;
    }

    const { columns, pair } = this.layout;
    const backOffset = this.card.widthMm + this.layout.gap;
    const place = (index) => ({ column: index % columns, row: Math.floor(index / columns) });

    if (this.sides === 1 || pair) {
      this.writePage(
        this.units.map((ids, index) => ({
          ...place(index),
          images: ids.map((id, side) => ({ id, dx: side === 0 ? 0 : backOffset })),
        })),
        { cutLines: this.cutLines }
      );
    } else {
      // Duplex: fronts, then backs mirrored left to right.
      this.writePage(
        this.units.map(([front], index) => ({ ...place(index), images: [{ id: front, dx: 0 }] })),
        { cutLines: this.cutLines }
      );
      this.writePage(
        this.units.map(([, back], index) => {
          const { column, row } = place(index);
          return { column: columns - 1 - column, row, images: [{ id: back, dx: 0 }] };
        }),
        { cutLines: false, back: true }
      );
    }

    this.units = [];
  }

  /** Writes the page tree and cross-reference table. */
  finish() {
    this.flushPage();

    this.writeObject(
      2,
      `<< /Type /Pages /Kids [${this.pageIds.map((id) => `${id} 0 R`).join(" ")}] /Count ${this.pageIds.length} >>`
    );

    const xrefOffset = this.offset;
    const size = this.nextId;
    const lines = ["xref", `0 ${size}`, "0000000000 65535 f "];

    for (let id = 1; id < size; id += 1) {
      lines.push(`${String(this.offsets[id] ?? 0).padStart(10, "0")} 00000 n `);
    }

    this.emit(
      `${lines.join("\n")}\ntrailer\n<< /Size ${size} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`
    );
  }
}
