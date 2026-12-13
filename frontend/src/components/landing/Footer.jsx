import { Link } from "react-router-dom";

import { useAuth } from "../../context/AuthContext";
import { Logo } from "../Navbar";

export default function Footer() {
  const { user } = useAuth();

  return (
    <>
      <section className="py-24 lg:py-32" aria-labelledby="cta-title">
        <div className="page flex flex-col items-start gap-8 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-[40rem]">
            <h2 id="cta-title" className="h2">
              Open the demo and press Generate
            </h2>
            <p className="lede mt-5">
              Twenty-four sample students, photos and a finished design are waiting in every new account. See your
              first stack of cards in under a minute.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            {user ? (
              <Link to="/dashboard" className="btn btn-primary btn-lg">
                Open dashboard
              </Link>
            ) : (
              <>
                <Link to="/register" className="btn btn-primary btn-lg">
                  Create free account
                </Link>
                <Link to="/login" className="btn btn-outline btn-lg">
                  Log in
                </Link>
              </>
            )}
          </div>
        </div>
      </section>

      <footer style={{ borderTop: "1px solid var(--border)" }}>
        <div className="page flex flex-col gap-6 py-10 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <Logo />
            <p className="mt-2 text-sm" style={{ color: "var(--muted)" }}>
              Bulk ID cards from a spreadsheet. Built by Harsh Goenka.
            </p>
          </div>
          <nav aria-label="Footer">
            <ul className="flex flex-wrap gap-x-1 gap-y-1 text-sm">
              <li>
                <a href="#how" className="nav-link">
                  How it works
                </a>
              </li>
              <li>
                <a href="#features" className="nav-link">
                  Features
                </a>
              </li>
              <li>
                <Link to="/privacy" className="nav-link">
                  Privacy policy
                </Link>
              </li>
              <li>
                <a href="https://github.com/Harsh-Goenka/Id-Card-Platform" className="nav-link" target="_blank" rel="noreferrer">
                  GitHub
                </a>
              </li>
              <li>
                <a href="mailto:harshgoenka2004@gmail.com" className="nav-link">
                  Contact
                </a>
              </li>
            </ul>
          </nav>
        </div>
      </footer>
    </>
  );
}
