import { useEffect, useState } from "react";
import { api } from "../api";
import { AnalyticsCharts } from "../components/AnalyticsCharts";
import { LoadingSpinner } from "../components/LoadingSpinner";
import { useToast } from "../components/ToastProvider";
import { AnalyticsResponse } from "../types";

export function AnalyticsPage() {
  const { toast } = useToast();
  const [analytics, setAnalytics] = useState<AnalyticsResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    (async () => {
      try {
        setLoading(true);
        const res = await api.get<AnalyticsResponse>("/analytics");
        setAnalytics(res.data);
      } catch (e: any) {
        toast({ type: "error", title: "Analytics error", message: e?.message ?? "Failed to fetch analytics" });
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  return (
    <section className="space-y-6">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-950">
        <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
          <div>
            <div className="text-lg font-bold">Analytics</div>
            <div className="text-sm text-slate-600 dark:text-slate-300">
              Aggregated log type and threat/severity distribution.
            </div>
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400">
            Updated from backend history
          </div>
        </div>
      </div>

      {loading ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-950">
          <LoadingSpinner label="Loading analytics..." />
        </div>
      ) : analytics ? (
        <AnalyticsCharts analytics={analytics} />
      ) : (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-600 shadow-sm dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300">
          No analytics available yet. Generate logs first.
        </div>
      )}
    </section>
  );
}

