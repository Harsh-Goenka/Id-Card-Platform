import { useEffect, useRef } from "react";
import { FileSpreadsheet, Images, LayoutTemplate, Printer } from "lucide-react";

import { usePrefersReducedMotion } from "./usePrefersReducedMotion";

const STEPS = [
  {
    icon: FileSpreadsheet,
    title: "Add your spreadsheet",
    text: "Excel or CSV, one row per person. If the file has several sheets, pick one or combine the ones that share columns.",
    detail: ["students.xlsx", "1,000 rows · 7 columns"],
  },
  {
    icon: Images,
    title: "Add the photos",
    text: "Drop a ZIP or a folder. Each photo is matched to its row by file name, so MC24-0417.jpg lands on Aarav's card.",
    detail: ["photos.zip", "998 of 1,000 matched"],
  },
  {
    icon: LayoutTemplate,
    title: "Place the fields once",
    text: "Upload your card background and drag the name, photo and QR code into place, or let Auto layout do it from your columns.",
    detail: ["Front and back", "11 boxes"],
  },
  {
    icon: Printer,
    title: "Generate and print",
    text: "Make every card, or just rows 101 to 150. You get a JPG for each card at its exact size and a PDF of print sheets.",
    detail: ["cards.zip", "1,000 cards · 100 A4 sheets"],
  },
];

export default function WorkflowSection() {
  const listRef = useRef(null);
  const railRef = useRef(null);
  const reducedMotion = usePrefersReducedMotion();

  // The rail beside the steps fills as you read down them.
  useEffect(() => {
    if (reducedMotion) {
      if (railRef.current) railRef.current.style.transform = "scaleY(1)";
      return undefined;
    }
    let frame = 0;
    const update = () => {
      frame = 0;
      const list = listRef.current;
      if (!list || !railRef.current) return;
      const rect = list.getBoundingClientRect();
      const middle = window.innerHeight * 0.6;
      const progress = Math.min(1, Math.max(0, (middle - rect.top) / rect.height));
      railRef.current.style.transform = `scaleY(${progress})`;
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
    };
  }, [reducedMotion]);

  return (
    <section id="how" className="scroll-mt-16 py-24 lg:py-32" aria-labelledby="how-title">
      <div className="page grid gap-12 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-20">
        <div className="lg:sticky lg:top-28 lg:self-start">
          <h2 id="how-title" className="h2">
            From a list of names to a stack of cards in four steps
          </h2>
          <p className="lede mt-5">
            The work you&apos;d do card by card in a design tool happens once. Change the design later and every card
            follows.
          </p>
        </div>

        <ol ref={listRef} className="relative">
          <span
            aria-hidden="true"
            className="absolute bottom-6 left-[21px] top-6 w-px"
            style={{ background: "var(--border)" }}
          />
          <span
            ref={railRef}
            aria-hidden="true"
            className="absolute bottom-6 left-[21px] top-6 w-px origin-top"
            style={{ background: "var(--primary)", transform: "scaleY(0)" }}
          />
          {STEPS.map((step, index) => (
            <li key={step.title} className="relative grid grid-cols-[44px_minmax(0,1fr)] gap-5 pb-12 last:pb-0">
              <span
                className="relative z-10 flex h-11 w-11 items-center justify-center rounded-full text-sm font-medium tabular-nums"
                style={{ background: "var(--surface)", border: "1px solid var(--border)", color: "var(--heading)" }}
              >
                {index + 1}
              </span>
              <div className="pt-2">
                <h3 className="text-xl" style={{ color: "var(--heading)" }}>
                  {step.title}
                </h3>
                <p className="mt-2 max-w-[34rem]" style={{ color: "var(--text)" }}>
                  {step.text}
                </p>
                <div
                  className="mt-5 flex max-w-[26rem] items-center gap-3 rounded-xl px-4 py-3"
                  style={{ background: "var(--surface)", border: "1px solid var(--border)" }}
                >
                  <step.icon size={20} color="var(--primary)" aria-hidden="true" />
                  <span className="min-w-0">
                    <span className="block truncate text-[0.9375rem] font-medium" style={{ color: "var(--heading)" }}>
                      {step.detail[0]}
                    </span>
                    <span className="block text-sm" style={{ color: "var(--muted)" }}>
                      {step.detail[1]}
                    </span>
                  </span>
                </div>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
