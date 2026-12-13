const GROUPS = [
  {
    title: "Your data",
    items: [
      ["Excel and CSV", "Workbooks with several sheets: use one, or combine sheets that share columns into one list."],
      ["Any range of rows", "Make rows 101 to 150 today and the rest next week. Files keep their spreadsheet row numbers."],
      ["Photos by file name", "A ZIP or a folder of photos, matched to rows automatically. Missing photos are listed before you print."],
    ],
  },
  {
    title: "The design",
    items: [
      ["Auto layout", "Choose the columns to show and the photo, name, details and QR code are placed for you, ready to adjust."],
      ["Photo shapes and borders", "Rounded, oval, hexagon, shield and more, with up to three borders in different colours."],
      ["Text that fits", "Long names shrink to fit their box. Add outline, shadow, glow or a reflection when the design calls for it."],
      ["QR codes and barcodes", "QR, Code 128, Code 39, Data Matrix, PDF417, EAN-13 and UPC-A, filled from any column."],
      ["Two-sided cards", "A separate background and layout for the back, printed in order for duplex."],
    ],
  },
  {
    title: "The print",
    items: [
      ["Any size, any resolution", "87 × 55 mm, CR80 or a badge of your own, from 72 to 1200 DPI."],
      ["Print sheets", "A PDF laid out on A4, A3 or Letter with your margins, row and column gaps, and thin cut lines."],
      ["One file per card", "A JPG for every card at its exact printed size, named after the row it came from."],
    ],
  },
];

export default function FeaturesSection() {
  return (
    <section
      id="features"
      className="scroll-mt-16 py-24 lg:py-32"
      style={{ background: "var(--surface)", borderBlock: "1px solid var(--border)" }}
      aria-labelledby="features-title"
    >
      <div className="page">
        <div className="max-w-[40rem]">
          <h2 id="features-title" className="h2">
            Everything a card needs, nothing you&apos;ll go looking for
          </h2>
          <p className="lede mt-5">Built for the person who has to print the whole school by Friday.</p>
        </div>

        <div className="mt-16 grid gap-14 lg:grid-cols-3 lg:gap-10">
          {GROUPS.map((group) => (
            <div key={group.title}>
              <h3
                className="pb-4 text-[0.9375rem] font-medium"
                style={{ color: "var(--muted)", fontFamily: "var(--font-body)", letterSpacing: 0, borderBottom: "1px solid var(--heading)" }}
              >
                {group.title}
              </h3>
              <dl>
                {group.items.map(([term, description]) => (
                  <div key={term} className="py-5" style={{ borderBottom: "1px solid var(--border)" }}>
                    <dt className="text-[1.0625rem] font-medium" style={{ color: "var(--heading)" }}>
                      {term}
                    </dt>
                    <dd className="mt-1.5 text-[0.9375rem]" style={{ color: "var(--text)" }}>
                      {description}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
