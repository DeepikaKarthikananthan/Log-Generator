import { useMemo } from "react";
import { LogEntry } from "../types";

export function LogTable({
  logs,
  page,
  pageSize,
  onPageChange,
}: {
  logs: LogEntry[];
  page: number;
  pageSize: number;
  onPageChange: (page: number) => void;
}) {
  const totalPages = Math.max(1, Math.ceil(logs.length / pageSize));
  const safePage = Math.min(Math.max(1, page), totalPages);
  const slice = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return logs.slice(start, start + pageSize);
  }, [logs, pageSize, safePage]);

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-950">
      <div className="overflow-x-auto">
        <table className="min-w-full border-separate border-spacing-0 text-left text-sm">
          <thead>
            <tr className="bg-slate-50 dark:bg-slate-900">
              {[
                "Timestamp",
                "IP",
                "Event Type",
                "Port",
                "Status",
                "Severity",
                "Message",
              ].map((h) => (
                <th key={h} className="border-b border-slate-200 px-3 py-3 font-semibold dark:border-slate-800">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {slice.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-3 py-6 text-center text-slate-500 dark:text-slate-400">
                  No logs to display.
                </td>
              </tr>
            ) : (
              slice.map((l) => (
                <tr key={l.timestamp + l.ip + l.message} className="hover:bg-slate-50 dark:hover:bg-slate-900/40">
                  <td className="border-b border-slate-100 px-3 py-2 whitespace-nowrap dark:border-slate-800">
                    {new Date(l.timestamp).toLocaleString()}
                  </td>
                  <td className="border-b border-slate-100 px-3 py-2 whitespace-nowrap dark:border-slate-800">
                    {l.ip}
                  </td>
                  <td className="border-b border-slate-100 px-3 py-2 dark:border-slate-800">{l.event_type}</td>
                  <td className="border-b border-slate-100 px-3 py-2 whitespace-nowrap dark:border-slate-800">{l.port}</td>
                  <td className="border-b border-slate-100 px-3 py-2 whitespace-nowrap dark:border-slate-800">{l.status}</td>
                  <td className="border-b border-slate-100 px-3 py-2 whitespace-nowrap dark:border-slate-800">
                    <span
                      className={[
                        "inline-flex rounded-full px-2 py-0.5 text-xs font-semibold",
                        l.severity === "low" && "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
                        l.severity === "medium" && "bg-amber-500/10 text-amber-700 dark:text-amber-300",
                        l.severity === "high" && "bg-rose-500/10 text-rose-700 dark:text-rose-300",
                      ].filter(Boolean).join(" ")}
                    >
                      {l.severity}
                    </span>
                  </td>
                  <td className="border-b border-slate-100 px-3 py-2 dark:border-slate-800 max-w-[420px]">
                    <div className="truncate" title={l.message}>
                      {l.message}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div className="mt-4 flex items-center justify-between gap-3">
        <div className="text-xs text-slate-500 dark:text-slate-400">
          Page {safePage} of {totalPages} (total {logs.length})
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={safePage <= 1}
            onClick={() => onPageChange(safePage - 1)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 disabled:opacity-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
          >
            Prev
          </button>
          <button
            type="button"
            disabled={safePage >= totalPages}
            onClick={() => onPageChange(safePage + 1)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 disabled:opacity-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
          >
            Next
          </button>
        </div>
      </div>
    </div>
  );
}

