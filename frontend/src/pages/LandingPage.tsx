import { useNavigate } from "react-router-dom";

export function LandingPage() {
  const navigate = useNavigate();
  return (
    <section className="rounded-2xl border border-slate-200 bg-gradient-to-br from-white to-slate-50 p-8 shadow-sm dark:border-slate-800 dark:bg-gradient-to-br dark:from-slate-950 dark:to-slate-900">
      <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
        <div className="max-w-2xl">
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
            SmartLog Generator
          </h1>
          <p className="mt-3 text-slate-700 dark:text-slate-200">
            Generate realistic synthetic logs for cybersecurity, system monitoring, and testing.
            Configure log types, constraints, anomalies, and export to TXT/JSON/Excel/PDF.
          </p>
          <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center">
            <button
              type="button"
              onClick={() => navigate("/generator")}
              className="inline-flex items-center justify-center rounded-xl bg-slate-900 px-5 py-3 text-sm font-semibold text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white"
            >
              Generate Logs
            </button>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              FastAPI backend + Faker-based generation + production exports
            </div>
          </div>
        </div>
        <div className="w-full md:max-w-sm">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-950">
            <div className="text-sm font-semibold">What you can do</div>
            <div className="mt-3 space-y-2 text-sm text-slate-700 dark:text-slate-200">
              <div className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-indigo-600" /> Choose log type
              </div>
              <div className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-cyan-600" /> Configure constraints & parameters
              </div>
              <div className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-emerald-600" /> Export to multiple formats
              </div>
              <div className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-rose-600" /> View analytics with charts
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

