import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Menu, X } from "lucide-react";

import { useAuth } from "../context/AuthContext";

const LINKS = [
  { href: "#how", label: "How it works" },
  { href: "#features", label: "Features" },
  { href: "#privacy", label: "Privacy" },
];

export function Logo() {
  return (
    <Link to="/" className="flex items-center gap-2.5" aria-label="Card Engine home">
      <svg width="32" height="32" viewBox="0 0 32 32" aria-hidden="true">
        <rect x="1" y="6" width="26" height="18" rx="4" fill="var(--primary)" opacity=".28" />
        <rect x="5" y="9" width="26" height="18" rx="4" fill="var(--primary)" />
        <rect x="9" y="14" width="6" height="8" rx="1.5" fill="#fff" />
        <rect x="18" y="15" width="9" height="2" rx="1" fill="#fff" />
        <rect x="18" y="19" width="6" height="2" rx="1" fill="#fff" opacity=".7" />
      </svg>
      <span className="text-lg font-semibold" style={{ fontFamily: "var(--font-display)", color: "var(--heading)" }}>
        Card Engine
      </span>
    </Link>
  );
}

export default function Navbar() {
  const { user } = useAuth();
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (event) => event.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <header
      className="sticky top-0 z-50 w-full"
      style={{
        background: scrolled || open ? "var(--surface)" : "transparent",
        borderBottom: `1px solid ${scrolled || open ? "var(--border)" : "transparent"}`,
        transition: "background-color var(--motion-200) var(--ease-out), border-color var(--motion-200) var(--ease-out)",
      }}
    >
      <nav className="mx-auto flex h-16 max-w-[1280px] items-center justify-between gap-6 px-5 sm:px-8" aria-label="Main">
        <Logo />

        <ul className="hidden items-center gap-1 md:flex">
          {LINKS.map((link) => (
            <li key={link.href}>
              <a href={link.href} className="nav-link">
                {link.label}
              </a>
            </li>
          ))}
        </ul>

        <div className="hidden items-center gap-2 md:flex">
          {user ? (
            <Link to="/dashboard" className="btn btn-primary">
              Open dashboard
            </Link>
          ) : (
            <>
              <Link to="/login" className="btn btn-quiet">
                Log in
              </Link>
              <Link to="/register" className="btn btn-primary">
                Create free account
              </Link>
            </>
          )}
        </div>

        <button
          type="button"
          className="flex h-11 w-11 items-center justify-center rounded-lg md:hidden"
          style={{ color: "var(--heading)" }}
          aria-expanded={open}
          aria-controls="mobile-menu"
          aria-label={open ? "Close menu" : "Open menu"}
          onClick={() => setOpen((value) => !value)}
        >
          {open ? <X size={22} /> : <Menu size={22} />}
        </button>
      </nav>

      {open && (
        <div id="mobile-menu" className="px-5 pb-5 md:hidden" style={{ background: "var(--surface)" }}>
          <ul className="flex flex-col">
            {LINKS.map((link) => (
              <li key={link.href} style={{ borderBottom: "1px solid var(--border)" }}>
                <a
                  href={link.href}
                  onClick={() => setOpen(false)}
                  className="flex min-h-12 items-center text-base"
                  style={{ color: "var(--heading)" }}
                >
                  {link.label}
                </a>
              </li>
            ))}
          </ul>
          <div className="mt-4 flex gap-2">
            {user ? (
              <Link to="/dashboard" className="btn btn-primary flex-1">
                Open dashboard
              </Link>
            ) : (
              <>
                <Link to="/login" className="btn btn-outline flex-1">
                  Log in
                </Link>
                <Link to="/register" className="btn btn-primary flex-1">
                  Create free account
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
