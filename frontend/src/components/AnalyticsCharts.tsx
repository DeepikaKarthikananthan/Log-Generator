import { Bar } from "react-chartjs-2";
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  Tooltip,
  Legend,
} from "chart.js";
import { AnalyticsResponse } from "../types";

ChartJS.register(CategoryScale, LinearScale, BarElement, Tooltip, Legend);

function BarChart({
  title,
  labels,
  values,
  colors,
}: {
  title: string;
  labels: string[];
  values: number[];
  colors: string[];
}) {
  const data = {
    labels,
    datasets: [
      {
        label: title,
        data: values,
        backgroundColor: colors,
      },
    ],
  };

  const options = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
    },
    scales: {
      y: {
        beginAtZero: true,
        ticks: { precision: 0 },
      },
    },
  } as const;

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-950">
      <div className="mb-2 flex items-center justify-between">
        <div className="text-sm font-semibold">{title}</div>
      </div>
      <div className="h-[280px]">
        <Bar data={data} options={options} />
      </div>
    </div>
  );
}

export function AnalyticsCharts({ analytics }: { analytics: AnalyticsResponse }) {
  const typeLabels = Object.keys(analytics.log_type_distribution ?? {});
  const typeValues = typeLabels.map((k) => analytics.log_type_distribution[k] ?? 0);
  const typeColors = ["#6366F1", "#06B6D4", "#F59E0B", "#22C55E", "#EF4444"].slice(0, Math.max(1, typeLabels.length));

  const threatLabels = Object.keys(analytics.threat_level_distribution ?? {});
  const threatValues = threatLabels.map((k) => analytics.threat_level_distribution[k] ?? 0);
  const threatColors = ["#16A34A", "#F59E0B", "#E11D48"];

  return (
    <div className="grid gap-4 md:grid-cols-2">
      <BarChart
        title="Log Type Distribution"
        labels={typeLabels}
        values={typeValues}
        colors={typeColors}
      />
      <BarChart
        title="Threat Level Distribution"
        labels={threatLabels}
        values={threatValues}
        colors={threatColors}
      />
    </div>
  );
}

