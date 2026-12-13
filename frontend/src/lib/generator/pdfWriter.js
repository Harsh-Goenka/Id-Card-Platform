/**
 * Streams an A4 print-sheet PDF of JPEG cards.
 *
 * Each card's JPEG bytes are embedded as-is (no re-encoding) and written
 * out as soon as they arrive, so memory use stays flat however many cards
 * there are. Cards are laid out in a grid with thin cut lines.
 */

const MM = 72 / 25.4;

const A4 = { width: 210, height: 297 };
const MARGIN = 5;
const GAP = 3;

const encoder = new TextEncoder();

const gridFor = (cardWidth, cardHeight) => {
  const usableWidth = A4.width - MARGIN * 2;
  const usableHeight = A4.height - MARGIN * 2;

  return {
    columns: Math.max(1, Math.floor((usableWidth + GAP) / (cardWidth + GAP))),
    rows: Math.max(1, Math.floor((usableHeight + GAP) / (cardHeight + GAP))),
  };
};

/** Picks the orientation that fits the most cards on a page. */
export const pageLayout = (cardWidthMm, cardHeightMm) => {
  const upright = gridFor(cardWidthMm, cardHeightMm);
  const turned = gridFor(cardHeightMm, cardWidthMm);
  const rotate = turned.columns * turned.rows > upright.columns * upright.rows;
  const grid = rotate ? turned : upright;
  const slotWidth = rotate ? cardHeightMm : cardWidthMm;
  const slotHeight = rotate ? cardWidthMm : cardHeightMm;

  const blockWidth = grid.columns * slotWidth + (grid.columns - 1) * GAP;
  const blockHeight = grid.rows * slotHeight + (grid.rows - 1) * GAP;

  return {
    ...grid,
    rotate,
    perPage: grid.columns * grid.rows,
    slotWidth,
    slotHeight,
    // Centre the grid on the page.
    left: (A4.width - blockWidth) / 2,
    top: (A4.height - blockHeight) / 2,
  };
};

const num = (value) => Number(value.toFixed(3)).toString();

export default class PdfWriter {
  /**
   * write(Uint8Array) receives the file bytes in order.
   * card: { widthMm, heightMm, pixelWidth, pixelHeight }
   */
  constructor(write, card) {
    this.write = write;
    this.card = card;
    this.layout = pageLayout(card.widthMm, card.heightMm);
    this.offset = 0;
    this.offsets = [];
    this.nextId = 3; // 1: catalog, 2: page tree (written last)
    this.pageIds = [];
    this.pageImages = [];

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

  /** Adds one card (baseline JPEG bytes). */
  addCard(jpegBytes) {
    const id = this.nextId++;

    this.writeStream(
      id,
      `/Type /XObject /Subtype /Image /Width ${this.card.pixelWidth} /Height ${this.card.pixelHeight} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode`,
      jpegBytes
    );

    this.pageImages.push(id);

    if (this.pageImages.length === this.layout.perPage) {
      this.flushPage();
    }
  }

  flushPage() {
    if (this.pageImages.length === 0) {
      return;
    }

    const { columns, rotate, slotWidth, slotHeight, left, top } = this.layout;
    const cardWidth = this.card.widthMm * MM;
    const cardHeight = this.card.heightMm * MM;
    const commands = ["0.75 G 0.25 w"];
    const resources = [];

    this.pageImages.forEach((imageId, index) => {
      const column = index % columns;
      const row = Math.floor(index / columns);
      const x = (left + column * (slotWidth + GAP)) * MM;
      // PDF y runs upwards from the bottom of the page.
      const y = (A4.height - top - (row + 1) * slotHeight - row * GAP) * MM;
      const name = `/I${index}`;

      resources.push(`${name} ${imageId} 0 R`);

      // Image space is a unit square; the matrix scales (and turns) it.
      const matrix = rotate
        ? `0 ${num(cardWidth)} ${num(-cardHeight)} 0 ${num(x + cardHeight)} ${num(y)}`
        : `${num(cardWidth)} 0 0 ${num(cardHeight)} ${num(x)} ${num(y)}`;

      commands.push(`q ${matrix} cm ${name} Do Q`);
      commands.push(
        `${num(x)} ${num(y)} ${num(slotWidth * MM)} ${num(slotHeight * MM)} re S`
      );
    });

    const content = encoder.encode(commands.join("\n"));
    const contentId = this.nextId++;
    const pageId = this.nextId++;

    this.writeStream(contentId, "", content);
    this.writeObject(
      pageId,
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${num(A4.width * MM)} ${num(A4.height * MM)}] /Resources << /XObject << ${resources.join(" ")} >> >> /Contents ${contentId} 0 R >>`
    );

    this.pageIds.push(pageId);
    this.pageImages = [];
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
