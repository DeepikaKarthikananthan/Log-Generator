import { Link, useLocation } from "react-router-dom";
import { DarkModeToggle } from "./DarkModeToggle";

function NavLink({ to, label }: { to: string; label: string }) {
  const location = useLocation();
  const active = location.pathname === to;
  return (
    <Link
      to={to}
      className={[
        "rounded-lg px-3 py-2 text-sm transition",
        active
          ? "bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900"
          : "text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800",
      ].join(" ")}
    >
      {label}
    </Link>
  );
}

export function Navbar() {
  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/80 backdrop-blur dark:border-slate-800 dark:bg-slate-950/70">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
        <div className="flex items-center gap-3">
          <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-indigo-600 to-cyan-500" />
          <div className="leading-tight">
            <div className="text-sm font-semibold">SmartLog Generator</div>
            <div className="text-xs text-slate-600 dark:text-slate-300">Synthetic logs for testing</div>
          </div>
        </div>
        <nav className="flex items-center gap-2">
          <NavLink to="/" label="Home" />
          <NavLink to="/generator" label="Generate" />
          <NavLink to="/analytics" label="Analytics" />
          <div className="ml-2">
            <DarkModeToggle />
          </div>
        </nav>
      </div>
    </header>
  );
}

