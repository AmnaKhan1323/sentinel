// ── Service Types ─────────────────────────────────────────
export type ServiceStatus = 'healthy' | 'degraded' | 'down' | 'unknown';
export type AlertSeverity = 'critical' | 'warning' | 'info';
export type IncidentStatus = 'investigating' | 'identified' | 'monitoring' | 'resolved';
export type MetricType = 'latency' | 'cpu' | 'memory' | 'error_rate' | 'request_count' | 'throughput';
export type AlertCondition = '>' | '<' | '>=' | '<=' | '==';

export interface Service {
  id: string;
  name: string;
  host: string;
  port: number;
  status: ServiceStatus;
  environment: string;
  region: string;
  last_heartbeat: string | null;
  created_at: string;
  updated_at: string;
}

export interface ServiceOverview extends Service {
  avg_latency: number;
  error_rate: number;
  request_count: number;
  uptime_percentage: number;
}

export interface Metric {
  time: string;
  service_id: string;
  metric_type: MetricType;
  value: number;
  unit: string | null;
  tags: Record<string, unknown>;
}

export interface PercentileData {
  time: string;
  p50: number;
  p95: number;
  p99: number;
}

export interface HealthCheck {
  id: string;
  service_id: string;
  status: ServiceStatus;
  response_time_ms: number | null;
  error_message: string | null;
  checked_at: string;
}

// ── Alert Types ───────────────────────────────────────────
export interface Alert {
  id: string;
  service_id: string | null;
  service_name?: string;
  alert_type: string;
  severity: AlertSeverity;
  message: string;
  metric_value: number | null;
  threshold: number | null;
  acknowledged: boolean;
  acknowledged_by: string | null;
  created_at: string;
  resolved_at: string | null;
}

export interface AlertRule {
  id: string;
  service_id: string | null;
  service_name?: string;
  metric_type: string;
  condition: AlertCondition;
  threshold: number;
  severity: AlertSeverity;
  cooldown_minutes: number;
  enabled: boolean;
  created_at: string;
}

// ── Incident Types ────────────────────────────────────────
export interface Incident {
  id: string;
  title: string;
  description: string | null;
  severity: AlertSeverity;
  status: IncidentStatus;
  services: string[];
  started_at: string;
  resolved_at: string | null;
  created_at: string;
  related_alerts?: Alert[];
}

// ── Dashboard Types ───────────────────────────────────────
export interface DashboardStats {
  total_services: number;
  healthy_count: number;
  degraded_count: number;
  down_count: number;
  avg_latency: number;
  total_requests: number;
  throughput: number;
  active_alerts: number;
  active_incidents: number;
}

// ── Chart Types ───────────────────────────────────────────
export interface ThroughputPoint {
  time: string;
  value: number;
}

export interface MetricAggregation {
  time: string;
  metric_type: string;
  avg_value: number;
  min_value: number;
  max_value: number;
  sample_count: number;
}

// ── WebSocket Types ───────────────────────────────────────
export interface WSMessage {
  type: string;
  payload: unknown;
  timestamp: string;
}

export interface MetricUpdate {
  service_id: string;
  service_name: string;
  status: ServiceStatus;
  latency: number;
  cpu: number;
  memory: number;
  error_rate: number;
  throughput: number;
}

// ── API Response Types ────────────────────────────────────
export interface ApiResponse<T> {
  data: T;
  total?: number;
  message?: string;
}

export interface ServiceDetail extends Service {
  health_checks: HealthCheck[];
  recent_metrics: MetricAggregation[];
  active_alerts: Alert[];
}
