import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import { SAMPLE_ROWS, drawFront, loadCardFonts } from "../landing/cardTextures";

/** A sample card, drawn by the same code as the landing page's 3D card. */
function SampleCard({ rowIndex }) {
  const [src, setSrc] = useState("");

  useEffect(() => {
    let cancelled = false;
    loadCardFonts().then(() => {
      if (!cancelled) setSrc(drawFront(SAMPLE_ROWS[rowIndex % SAMPLE_ROWS.length]).toDataURL("image/png"));
    });
    return () => {
      cancelled = true;
    };
  }, [rowIndex]);

  return (
    <div className="aspect-[1.585] w-full">
      {src && <img src={src} alt="" className="h-full w-full" style={{ filter: "drop-shadow(0 24px 40px rgba(0,0,0,.35))" }} />}
    </div>
  );
}

/**
 * Layout for the log-in and sign-up pages: an ink panel with a sample card on
 * wide screens, and the form on the right.
 */
export default function AuthShell({ title, text, children }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]" style={{ background: "var(--bg)" }}>
      <aside
        className="hidden flex-col justify-between overflow-hidden p-12 lg:sticky lg:top-0 lg:flex lg:h-screen"
        style={{ background: "var(--ink)", color: "#E7E4DD" }}
      >
        <Link to="/" className="flex items-center gap-2.5" aria-label="Card Engine home">
          <svg width="32" height="32" viewBox="0 0 32 32" aria-hidden="true">
            <rect x="1" y="6" width="26" height="18" rx="4" fill="#C6B9A7" opacity=".35" />
            <rect x="5" y="9" width="26" height="18" rx="4" fill="#C6B9A7" />
            <rect x="9" y="14" width="6" height="8" rx="1.5" fill="#1F2420" />
            <rect x="18" y="15" width="9" height="2" rx="1" fill="#1F2420" />
            <rect x="18" y="19" width="6" height="2" rx="1" fill="#1F2420" opacity=".7" />
          </svg>
          <span className="text-lg font-semibold" style={{ fontFamily: "var(--font-display)", color: "#fff" }}>
            Card Engine
          </span>
        </Link>

        <div className="relative mx-auto w-full max-w-[440px]">
          <div className="absolute inset-x-8 -top-6" style={{ transform: "rotate(-5deg)", opacity: 0.5 }}>
            <SampleCard rowIndex={3} />
          </div>
          <div className="relative" style={{ transform: "rotate(2deg)" }}>
            <SampleCard rowIndex={1} />
          </div>
        </div>

        <div>
          <h1 className="max-w-[26rem] text-[2rem] leading-tight" style={{ color: "#fff" }}>
            {title}
          </h1>
          <p className="mt-4 max-w-[28rem]" style={{ color: "#C9C5BC" }}>
            {text}
          </p>
        </div>
      </aside>

      <main className="flex flex-col px-5 py-6 sm:px-10">
        <Link to="/" className="flex items-center gap-2.5 lg:hidden" aria-label="Card Engine home">
          <svg width="28" height="28" viewBox="0 0 32 32" aria-hidden="true">
            <rect x="5" y="9" width="26" height="18" rx="4" fill="var(--primary)" />
            <rect x="9" y="14" width="6" height="8" rx="1.5" fill="#fff" />
            <rect x="18" y="15" width="9" height="2" rx="1" fill="#fff" />
          </svg>
          <span className="font-semibold" style={{ fontFamily: "var(--font-display)", color: "var(--heading)" }}>
            Card Engine
          </span>
        </Link>
        <div className="flex flex-1 items-center justify-center py-10">
          <div className="w-full max-w-md">{children}</div>
        </div>
      </main>
    </div>
  );
}
