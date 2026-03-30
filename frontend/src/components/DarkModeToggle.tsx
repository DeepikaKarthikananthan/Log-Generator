import { useDarkMode } from "../hooks/useDarkMode";

export function DarkModeToggle() {
  const { dark, setDark } = useDarkMode();

  return (
    <button
      type="button"
      onClick={() => setDark(!dark)}
      className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
      aria-label="Toggle dark mode"
    >
      {dark ? "Dark" : "Light"}
    </button>
  );
}

