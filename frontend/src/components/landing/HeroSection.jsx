import { Suspense, lazy, useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Pause, Play } from "lucide-react";

import { useAuth } from "../../context/AuthContext";
import { SAMPLE_ROWS } from "./cardTextures";
import { usePrefersReducedMotion } from "./usePrefersReducedMotion";

const HeroCard3D = lazy(() => import("./HeroCard3D"));

const ROW_MS = 3600;

export default function HeroSection() {
  const { user } = useAuth();
  const reducedMotion = usePrefersReducedMotion();
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [ready, setReady] = useState(false);
  const sectionRef = useRef(null);
  const copyRef = useRef(null);
  const spreadRef = useRef(0);
  const onReady = useCallback(() => setReady(true), []);

  // Move to the next row on a timer, like the generator working down the sheet.
  useEffect(() => {
    if (paused || reducedMotion) return undefined;
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") {
        setIndex((value) => (value + 1) % SAMPLE_ROWS.length);
      }
    }, ROW_MS);
    return () => clearInterval(timer);
  }, [paused, reducedMotion]);

  // Scroll progress through the hero fans the deck out and eases the copy back.
  useEffect(() => {
    if (reducedMotion) return undefined;
    let frame = 0;
    const update = () => {
      frame = 0;
      const section = sectionRef.current;
      if (!section) return;
      const rect = section.getBoundingClientRect();
      const travel = Math.max(1, rect.height - window.innerHeight);
      const progress = Math.min(1, Math.max(0, -rect.top / travel));
      spreadRef.current = progress;
      if (copyRef.current) {
        copyRef.current.style.transform = `translate3d(0, ${progress * -56}px, 0)`;
        copyRef.current.style.opacity = String(1 - progress * 0.35);
      }
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [reducedMotion]);

  const row = SAMPLE_ROWS[index];

  return (
    <section
      ref={sectionRef}
      className={reducedMotion ? "relative" : "relative lg:h-[170vh]"}
      aria-labelledby="hero-title"
    >
      <div className={reducedMotion ? "" : "lg:sticky lg:top-16 lg:h-[calc(100vh-4rem)]"}>
        <div className="page grid h-full items-center gap-12 pb-16 pt-8 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:gap-8 lg:py-0">
          <div ref={copyRef}>
            <p className="reveal mb-6 text-[0.9375rem]" style={{ color: "var(--muted)" }}>
              ID cards from a spreadsheet, for schools, colleges and offices
            </p>

            <h1 id="hero-title" className="display">
              <span className="reveal-line">
                <span style={{ animationDelay: "80ms" }}>Bulk ID cards,</span>
              </span>
              <span className="reveal-line">
                <span style={{ animationDelay: "170ms" }}>designed once,</span>
              </span>
              <span className="reveal-line">
                <span style={{ animationDelay: "260ms" }}>printed in minutes.</span>
              </span>
            </h1>

            <p className="reveal lede mt-7" style={{ animationDelay: "400ms" }}>
              Card Engine turns your Excel sheet and student or staff photos into finished ID cards. Design the
              card once and it fills in every name, photo, ID number and QR code, ready to print.
            </p>

            <div className="reveal mt-9 flex flex-wrap gap-3" style={{ animationDelay: "480ms" }}>
              {user ? (
                <Link to="/dashboard" className="btn btn-primary btn-lg">
                  Open the live demo
                </Link>
              ) : (
                <>
                  <Link to="/register" className="btn btn-primary btn-lg">
                    Create free account
                  </Link>
                  <Link to="/login" className="btn btn-outline btn-lg">
                    Log in to try the demo
                  </Link>
                </>
              )}
            </div>
            <p className="reveal mt-4 text-sm" style={{ color: "var(--muted)", animationDelay: "540ms" }}>
              Every account comes with a ready-made demo of 24 students.
            </p>
          </div>

          <div className="reveal relative pb-4" style={{ animationDelay: "200ms" }}>
            <div className="relative mx-auto aspect-[1.12] w-full max-w-[700px]">
              <span className="crop tl" aria-hidden="true" />
              <span className="crop tr" aria-hidden="true" />
              <span className="crop bl" aria-hidden="true" />
              <span className="crop br" aria-hidden="true" />

              <div
                className="absolute inset-4"
                style={{ opacity: ready ? 1 : 0, transition: "opacity var(--motion-300) var(--ease-out)" }}
              >
                <Suspense fallback={null}>
                  <HeroCard3D index={index} spreadRef={spreadRef} reducedMotion={reducedMotion} onReady={onReady} />
                </Suspense>
              </div>

              <p className="sr-only" aria-live="polite">
                Showing the card for {row.name}, row {index + 1}.
              </p>

              {!reducedMotion && (
                <button
                  type="button"
                  onClick={() => setPaused((value) => !value)}
                  className="absolute right-3 top-3 flex h-11 w-11 items-center justify-center rounded-full"
                  style={{ background: "var(--surface)", border: "1px solid var(--border)", color: "var(--heading)" }}
                  aria-label={paused ? "Play the card animation" : "Pause the card animation"}
                >
                  {paused ? <Play size={16} /> : <Pause size={16} />}
                </button>
              )}
            </div>

            <SampleSheet index={index} onPick={setIndex} />
          </div>
        </div>
      </div>
    </section>
  );
}

/** Four rows around the current one, so the sheet stays compact. */
const visibleRows = (index) => {
  const start = Math.min(Math.max(0, index - 1), SAMPLE_ROWS.length - 4);
  return SAMPLE_ROWS.slice(start, start + 4).map((item, offset) => ({ item, rowIndex: start + offset }));
};

/** The spreadsheet the hero cards come from; the current row is highlighted. */
function SampleSheet({ index, onPick }) {
  return (
    <div
      className="relative mx-auto -mt-4 w-full max-w-[520px] overflow-hidden rounded-xl text-sm lg:absolute lg:-bottom-6 lg:left-0 lg:mt-0 lg:w-[340px]"
      style={{ background: "var(--surface)", border: "1px solid var(--border)", boxShadow: "var(--shadow-lg)" }}
    >
      <div
        className="flex items-center justify-between px-4 py-2.5"
        style={{ color: "var(--muted)" }}
      >
        <span className="font-medium" style={{ color: "var(--heading)" }}>
          students.xlsx
        </span>
        <span className="text-xs tabular-nums">Row {index + 1} of 1,000</span>
      </div>
      <table className="w-full border-collapse text-left">
        <caption className="sr-only">Sample spreadsheet rows. Choose a row to see its card.</caption>
        <tbody>
          {visibleRows(index).map(({ item, rowIndex }) => {
            const active = rowIndex === index;
            return (
              <tr
                key={item.id}
                className="sheet-row"
                style={{
                  background: active ? "var(--primary)" : "transparent",
                  color: active ? "#fff" : "var(--text)",
                  borderTop: "1px solid var(--border)",
                }}
              >
                <td className="p-0">
                  <button
                    type="button"
                    onClick={() => onPick(rowIndex)}
                    aria-pressed={active}
                    className="flex min-h-11 w-full items-center gap-4 px-4 text-left"
                  >
                    <span className="w-[5.5rem] shrink-0 tabular-nums" style={{ opacity: 0.75 }}>
                      {item.id}
                    </span>
                    <span className="truncate font-medium">{item.name}</span>
                  </button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
