export type LogType = "web" | "network" | "system" | "security" | "iot";
export type SeverityLevel = "low" | "medium" | "high";

export type LogEntry = {
  timestamp: string; // ISO string
  ip: string;
  event_type: string;
  port: number;
  status: string;
  severity: SeverityLevel;
  message: string;
  log_type: LogType;
};

export type GenerateLogsRequest = {
  log_types: LogType[];
  count: number;
  start_date: string; // YYYY-MM-DD
  end_date: string; // YYYY-MM-DD
  ip_range?: string | null;
  severities: SeverityLevel[];
  attack_types?: string[] | null;
  include_anomalies: boolean;
  include_noise: boolean;
};

export type GenerateLogsResponse = {
  generation_id: string;
  log_types: LogType[];
  count: number;
  logs: LogEntry[];
  summary: Record<string, unknown>;
};

export type AnalyticsResponse = {
  total_logs: number;
  log_type_distribution: Record<string, number>;
  threat_level_distribution: Record<string, number>;
  recent_generation_ids: string[];
};

