import { useMemo, useState } from "react";
import { api } from "../api";
import { LogEntry, GenerateLogsRequest, LogType, SeverityLevel, AnalyticsResponse } from "../types";
import { LoadingSpinner } from "../components/LoadingSpinner";
import { LogTable } from "../components/LogTable";
import { useToast } from "../components/ToastProvider";
import { AnalyticsCharts } from "../components/AnalyticsCharts";

const LOG_TYPE_OPTIONS: { value: LogType; label: string }[] = [
  { value: "web", label: "Web Server Logs" },
  { value: "network", label: "Network Logs" },
  { value: "system", label: "System Logs" },
  { value: "security", label: "Security Logs" },
  { value: "iot", label: "IoT Logs" },
];

const ATTACK_OPTIONS = [
  "Brute Force",
  "DDoS",
  "Malware",
  "SQL Injection",
  "Phishing",
  "Port Scan",
  "XSS",
  "Credential Stuffing",
];

const SEVERITY_OPTIONS: { value: SeverityLevel; label: string }[] = [
  { value: "low", label: "Low" },
  { value: "medium", label: "Medium" },
  { value: "high", label: "High" },
];

function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <label className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-800 dark:bg-slate-950">
      <span className="text-slate-700 dark:text-slate-200">{label}</span>
      <span className="relative inline-flex h-6 w-11 items-center">
        <input
          type="checkbox"
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
          className="peer sr-only"
        />
        <span className="peer h-6 w-11 rounded-full bg-slate-200 transition peer-checked:bg-indigo-600" />
        <span className="absolute left-[3px] h-5 w-5 rounded-full bg-white shadow-sm transition peer-checked:translate-x-5" />
      </span>
    </label>
  );
}

function getTodayStr() {
  const d = new Date();
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

function subDaysStr(days: number) {
  const d = new Date();
  d.setDate(d.getDate() - days);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

export function GeneratorPage() {
  const { toast } = useToast();

  const [logTypes, setLogTypes] = useState<LogType[]>(["security"]);
  const [count, setCount] = useState<number>(200);
  const [startDate, setStartDate] = useState<string>(subDaysStr(1));
  const [endDate, setEndDate] = useState<string>(getTodayStr());
  const [ipRange, setIpRange] = useState<string>("");
  const [severities, setSeverities] = useState<SeverityLevel[]>(["medium"]);
  const [attackTypes, setAttackTypes] = useState<string[]>(["Brute Force", "DDoS"]);

  const [includeAnomalies, setIncludeAnomalies] = useState<boolean>(true);
  const [includeNoise, setIncludeNoise] = useState<boolean>(true);

  const [loading, setLoading] = useState<boolean>(false);
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [generationId, setGenerationId] = useState<string | null>(null);
  const [errorText, setErrorText] = useState<string | null>(null);

  const [search, setSearch] = useState<string>("");
  const [page, setPage] = useState<number>(1);
  const pageSize = 10;

  const [analytics, setAnalytics] = useState<AnalyticsResponse | null>(null);
  const [analyticsLoading, setAnalyticsLoading] = useState<boolean>(false);

  const [downloadProgress, setDownloadProgress] = useState<number | null>(null);
  const [uploadFormatKey, setUploadFormatKey] = useState<string | null>(null);

  const filteredLogs = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return logs;
    return logs.filter((l) => {
      return (
        l.ip.toLowerCase().includes(q) ||
        l.event_type.toLowerCase().includes(q) ||
        l.severity.toLowerCase().includes(q) ||
        l.message.toLowerCase().includes(q)
      );
    });
  }, [logs, search]);

  async function fetchAnalytics() {
    try {
      setAnalyticsLoading(true);
      const res = await api.get<AnalyticsResponse>("/analytics");
      setAnalytics(res.data);
    } catch (e: any) {
      toast({ type: "error", title: "Analytics error", message: e?.message ?? "Failed to fetch analytics" });
    } finally {
      setAnalyticsLoading(false);
    }
  }

  async function handleGenerate() {
    try {
      setLoading(true);
      setErrorText(null);
      setLogs([]);
      setGenerationId(null);
      setPage(1);

      const payload: GenerateLogsRequest = {
        log_types: logTypes,
        count,
        start_date: startDate,
        end_date: endDate,
        ip_range: ipRange.trim() ? ipRange.trim() : null,
        severities,
        attack_types: logTypes.includes("security") ? attackTypes : null,
        include_anomalies: includeAnomalies,
        include_noise: includeNoise,
      };

      const res = await api.post("/generate-logs", payload);
      setGenerationId(res.data.generation_id);
      setLogs(res.data.logs);
      toast({ type: "success", title: "Logs generated", message: `Generated ${res.data.count} events.` });
      fetchAnalytics();
    } catch (e: any) {
      const detail = e?.response?.data?.detail || e?.message || "Failed to generate logs";
      setErrorText(String(detail));
      toast({ type: "error", title: "Generation failed", message: String(detail) });
    } finally {
      setLoading(false);
    }
  }

  async function download(
    format: "txt" | "json" | "csv" | "pdf",
    options?: { excel?: boolean },
  ) {
    if (!generationId) {
      toast({ type: "info", title: "Generate first", message: "Please generate logs before exporting." });
      return;
    }
    try {
      setDownloadProgress(0);
      const res = await api.get(`/download/${format}`, {
        params: {
          request_id: generationId,
          ...(format === "csv" ? { excel: !!options?.excel } : {}),
        },
        responseType: "blob",
        onDownloadProgress: (evt) => {
          if (!evt.total) return;
          const pct = Math.round((evt.loaded / evt.total) * 100);
          setDownloadProgress(pct);
        },
      });

      const contentDisposition = res.headers["content-disposition"] as string | undefined;
      let filename = `smartlog_${generationId}.${options?.excel ? "xlsx" : format}`;
      if (contentDisposition) {
        const match = contentDisposition.match(/filename="?([^"]+)"?/);
        if (match?.[1]) filename = match[1];
      }

      const blob = new Blob([res.data], { type: res.headers["content-type"] });
      const savePicker = (
        window as Window & {
          showSaveFilePicker?: (options?: { suggestedName?: string }) => Promise<FileSystemFileHandle>;
        }
      ).showSaveFilePicker;
      if (typeof savePicker === "function") {
        try {
          const handle = await savePicker({ suggestedName: filename });
          const writable = await handle.createWritable();
          await writable.write(blob);
          await writable.close();
          toast({ type: "success", title: "Saved", message: `Choose a folder in the system dialog: ${filename}` });
          return;
        } catch (err: unknown) {
          const name = err && typeof err === "object" && "name" in err ? String((err as { name: string }).name) : "";
          if (name === "AbortError") return;
        }
      }

      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);

      toast({ type: "success", title: "Download started", message: filename });
    } catch (e: any) {
      const detail = e?.response?.data?.detail || e?.message || "Download failed";
      toast({ type: "error", title: "Export failed", message: String(detail) });
    } finally {
      setDownloadProgress(null);
    }
  }

  async function uploadLogToAnalyzer(format: "txt" | "json" | "csv" | "pdf", options?: { excel?: boolean }) {
    if (!generationId) {
      toast({ type: "info", title: "Generate first", message: "Please generate logs before uploading." });
      return;
    }
    const key = format === "csv" && options?.excel ? "xlsx" : format;
    try {
      setUploadFormatKey(key);
      const res = await api.post<{ ok: boolean; path: string; filename: string }>("/upload-to-analyzer", null, {
        params: {
          request_id: generationId,
          format,
          ...(format === "csv" ? { excel: !!options?.excel } : {}),
        },
      });
      toast({
        type: "success",
        title: "Uploaded to analyzer folder",
        message: res.data.filename,
      });
    } catch (e: unknown) {
      const err = e as { response?: { data?: { detail?: string } }; message?: string };
      const detail = err?.response?.data?.detail;
      const message = (typeof detail === "string" ? detail : err?.message) || "Upload failed";
      toast({ type: "error", title: "Upload failed", message: String(message) });
    } finally {
      setUploadFormatKey(null);
    }
  }

  return (
    <div className="space-y-6">
      <section className="grid gap-4 lg:grid-cols-3">
        <div className="lg:col-span-1">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-950">
            <div className="mb-4 text-lg font-bold">Log Generator</div>

            <div className="space-y-4">
              <div>
                <div className="text-xs font-semibold text-slate-600 dark:text-slate-300">Log types</div>
                <div className="mt-2 grid grid-cols-1 gap-2">
                  {LOG_TYPE_OPTIONS.map((o) => {
                    const checked = logTypes.includes(o.value);
                    return (
                      <label
                        key={o.value}
                        className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) => {
                            const on = e.target.checked;
                            setLogTypes((prev) => {
                              if (on) return Array.from(new Set([...prev, o.value]));
                              const next = prev.filter((x) => x !== o.value);
                              return next.length ? next : prev;
                            });
                          }}
                        />
                        <span>{o.label}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">Number of Logs</label>
                <input
                  type="number"
                  value={count}
                  onChange={(e) => setCount(Number(e.target.value))}
                  min={1}
                  max={1000}
                  className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-800 dark:bg-slate-900"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">Start Date</label>
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-800 dark:bg-slate-900"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">End Date</label>
                  <input
                    type="date"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-800 dark:bg-slate-900"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                  IP Range (optional)
                </label>
                <input
                  value={ipRange}
                  onChange={(e) => setIpRange(e.target.value)}
                  placeholder="CIDR or start-end (e.g. 192.168.1.0/24)"
                  className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-800 dark:bg-slate-900"
                />
              </div>

              <div>
                <div className="text-xs font-semibold text-slate-600 dark:text-slate-300">Severity levels</div>
                <div className="mt-2 flex flex-wrap gap-2">
                  {SEVERITY_OPTIONS.map((o) => {
                    const checked = severities.includes(o.value);
                    return (
                      <label
                        key={o.value}
                        className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) => {
                            const on = e.target.checked;
                            setSeverities((prev) => {
                              if (on) return Array.from(new Set([...prev, o.value]));
                              const next = prev.filter((x) => x !== o.value);
                              return next.length ? next : prev;
                            });
                          }}
                        />
                        <span>{o.label}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div>
                <div className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Attack Types
                  <span className="text-[11px] font-normal text-slate-500 dark:text-slate-400">
                    {logTypes.includes("security") ? " (included in batch when security is selected)" : " (only if security is selected)"}
                  </span>
                </div>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  {ATTACK_OPTIONS.map((a) => {
                    const checked = attackTypes.includes(a);
                    return (
                      <label
                        key={a}
                        className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) => {
                            const on = e.target.checked;
                            setAttackTypes((prev) => {
                              if (on) return Array.from(new Set([...prev, a]));
                              return prev.filter((x) => x !== a);
                            });
                          }}
                        />
                        <span className="truncate">{a}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div className="grid gap-3">
                <Toggle checked={includeAnomalies} onChange={setIncludeAnomalies} label="Include anomalies" />
                <Toggle checked={includeNoise} onChange={setIncludeNoise} label="Include random noise" />
              </div>

              {errorText ? (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800 dark:border-rose-900/40 dark:bg-rose-900/20 dark:text-rose-200">
                  {errorText}
                </div>
              ) : null}

              <button
                type="button"
                onClick={handleGenerate}
                disabled={loading}
                className="mt-1 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-60"
              >
                {loading ? <LoadingSpinner label="Generating..." /> : "Generate Logs"}
              </button>

              {generationId ? (
                <div className="text-xs text-slate-600 dark:text-slate-300">
                  <div className="font-semibold">Generation ID</div>
                  <div className="break-all">{generationId}</div>
                </div>
              ) : null}
            </div>
          </div>
        </div>

        <div className="lg:col-span-2 space-y-6">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-950">
            <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
              <div>
                <div className="text-lg font-bold">Preview</div>
                <div className="text-sm text-slate-600 dark:text-slate-300">
                  Search and paginate generated logs.
                </div>
              </div>

              <div className="flex items-center gap-3">
                <input
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Search by IP, severity, event, message..."
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-800 dark:bg-slate-900 md:w-72"
                />
              </div>
            </div>

            <div className="mt-4">
              <LogTable logs={filteredLogs} page={page} pageSize={pageSize} onPageChange={setPage} />
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-950">
            <div className="flex items-center justify-between gap-4">
              <div>
                <div className="text-lg font-bold">Export</div>
                <div className="text-sm text-slate-600 dark:text-slate-300">
                  Download the last generated logs in multiple formats.
                </div>
              </div>

              {downloadProgress !== null ? (
                <div className="w-[220px]">
                  <div className="text-xs text-slate-600 dark:text-slate-300">Download progress</div>
                  <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                    <div
                      className="h-full bg-indigo-600 transition-all"
                      style={{ width: `${downloadProgress}%` }}
                    />
                  </div>
                  <div className="mt-1 text-xs text-slate-600 dark:text-slate-300">{downloadProgress}%</div>
                </div>
              ) : null}
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <button
                type="button"
                disabled={!generationId || downloadProgress !== null}
                onClick={() => download("txt")}
                className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-60 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100"
              >
                Download TXT
              </button>
              <button
                type="button"
                disabled={!generationId || downloadProgress !== null}
                onClick={() => download("json")}
                className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-60 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100"
              >
                Download JSON
              </button>
              <button
                type="button"
                disabled={!generationId || downloadProgress !== null}
                onClick={() => download("csv", { excel: true })}
                className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-60 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100"
              >
                Download Excel
              </button>
              <button
                type="button"
                disabled={!generationId || downloadProgress !== null}
                onClick={() => download("pdf")}
                className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-60 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100"
              >
                Download PDF
              </button>
            </div>

            <div className="mt-4">
              <div className="mb-2 text-xs font-semibold text-slate-600 dark:text-slate-400">Upload to CyberThreatMPI folder</div>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <button
                  type="button"
                  disabled={!generationId || downloadProgress !== null || uploadFormatKey !== null}
                  onClick={() => uploadLogToAnalyzer("txt")}
                  className="rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-3 text-sm font-semibold text-indigo-900 hover:bg-indigo-100 disabled:opacity-60 dark:border-indigo-800 dark:bg-indigo-950/50 dark:text-indigo-100 dark:hover:bg-indigo-950/80"
                >
                  {uploadFormatKey === "txt" ? <LoadingSpinner label="Uploading..." /> : "Upload TXT"}
                </button>
                <button
                  type="button"
                  disabled={!generationId || downloadProgress !== null || uploadFormatKey !== null}
                  onClick={() => uploadLogToAnalyzer("json")}
                  className="rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-3 text-sm font-semibold text-indigo-900 hover:bg-indigo-100 disabled:opacity-60 dark:border-indigo-800 dark:bg-indigo-950/50 dark:text-indigo-100 dark:hover:bg-indigo-950/80"
                >
                  {uploadFormatKey === "json" ? <LoadingSpinner label="Uploading..." /> : "Upload JSON"}
                </button>
                <button
                  type="button"
                  disabled={!generationId || downloadProgress !== null || uploadFormatKey !== null}
                  onClick={() => uploadLogToAnalyzer("csv", { excel: true })}
                  className="rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-3 text-sm font-semibold text-indigo-900 hover:bg-indigo-100 disabled:opacity-60 dark:border-indigo-800 dark:bg-indigo-950/50 dark:text-indigo-100 dark:hover:bg-indigo-950/80"
                >
                  {uploadFormatKey === "xlsx" ? <LoadingSpinner label="Uploading..." /> : "Upload Excel"}
                </button>
                <button
                  type="button"
                  disabled={!generationId || downloadProgress !== null || uploadFormatKey !== null}
                  onClick={() => uploadLogToAnalyzer("pdf")}
                  className="rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-3 text-sm font-semibold text-indigo-900 hover:bg-indigo-100 disabled:opacity-60 dark:border-indigo-800 dark:bg-indigo-950/50 dark:text-indigo-100 dark:hover:bg-indigo-950/80"
                >
                  {uploadFormatKey === "pdf" ? <LoadingSpinner label="Uploading..." /> : "Upload PDF"}
                </button>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-950">
            <div className="flex items-center justify-between gap-4">
              <div>
                <div className="text-lg font-bold">Analytics</div>
                <div className="text-sm text-slate-600 dark:text-slate-300">
                  Log type and threat/severity distribution.
                </div>
              </div>

              <button
                type="button"
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
                disabled={analyticsLoading}
                onClick={fetchAnalytics}
              >
                {analyticsLoading ? "Refreshing..." : "Refresh"}
              </button>
            </div>

            <div className="mt-4">
              {analytics ? (
                <AnalyticsCharts analytics={analytics} />
              ) : (
                <div className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
                  Generate logs to see analytics.
                </div>
              )}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

