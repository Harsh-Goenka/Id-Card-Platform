import { LogOut } from "lucide-react";

import { useAuth } from "../../context/AuthContext";
import { Logo } from "../Navbar";

const greetingFor = (hour) => (hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening");

export default function DashboardHeader() {
  const { user, signOut } = useAuth();
  const greeting = greetingFor(new Date().getHours());

  return (
    <header
      className="sticky top-0 z-40 w-full"
      style={{ background: "var(--surface)", borderBottom: "1px solid var(--border)" }}
    >
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-5 sm:px-6">
        <Logo />

        <div className="flex min-w-0 items-center gap-2 sm:gap-4">
          <p className="hidden min-w-0 truncate text-[0.9375rem] sm:block" style={{ color: "var(--muted)" }}>
            {greeting},{" "}
            <span className="font-medium" style={{ color: "var(--heading)" }}>
              {user?.name}
            </span>
          </p>
          <button type="button" onClick={signOut} className="btn btn-outline" aria-label="Log out">
            <LogOut size={16} aria-hidden="true" />
            <span className="hidden sm:inline">Log out</span>
          </button>
        </div>
      </div>
    </header>
  );
}
