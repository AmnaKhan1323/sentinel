// =============================================
// Sentinel — TypeScript Models & Interfaces
// =============================================

export enum ServiceStatus {
  Healthy = 'healthy',
  Degraded = 'degraded',
  Down = 'down',
  Unknown = 'unknown',
}

export enum AlertSeverity {
  Critical = 'critical',
  Warning = 'warning',
  Info = 'info',
}

export enum MetricType {
  Latency = 'latency',
  CPU = 'cpu',
  Memory = 'memory',
  ErrorRate = 'error_rate',
  RequestCount = 'request_count',
  Throughput = 'throughput',
}

export enum IncidentStatus {
  Investigating = 'investigating',
  Identified = 'identified',
  Monitoring = 'monitoring',
  Resolved = 'resolved',
}

export enum AlertCondition {
  GreaterThan = '>',
  LessThan = '<',
  GreaterThanOrEqual = '>=',
  LessThanOrEqual = '<=',
  Equal = '==',
}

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

export interface Metric {
  time: string;
  service_id: string;
  metric_type: MetricType;
  value: number;
  unit: string | null;
  tags: Record<string, any>;
}

export interface MetricInput {
  service_id: string;
  metric_type: string;
  value: number;
  unit?: string;
  tags?: Record<string, any>;
  timestamp?: string;
}

export interface HealthCheck {
  id: string;
  service_id: string;
  status: ServiceStatus;
  response_time_ms: number | null;
  error_message: string | null;
  checked_at: string;
}

export interface Alert {
  id: string;
  service_id: string | null;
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
  metric_type: string;
  condition: string;
  threshold: number;
  severity: AlertSeverity;
  cooldown_minutes: number;
  enabled: boolean;
  created_at: string;
}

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
}

export interface PercentileData {
  time: string;
  p50: number;
  p95: number;
  p99: number;
}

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

export interface ServiceOverview extends Service {
  avg_latency: number;
  error_rate: number;
  request_count: number;
  uptime_percentage: number;
}

export interface MetricBatch {
  metrics: MetricInput[];
  received_at: number;
}

export interface WebSocketMessage {
  type: string;
  payload: any;
  timestamp: string;
}

export interface WebSocketSubscription {
  channel: string;
  service_id?: string;
}

export interface PaginationParams {
  page: number;
  limit: number;
  offset: number;
}

export interface TimeRange {
  start: string;
  end: string;
}

export interface RollingStats {
  count: number;
  mean: number;
  m2: number; // For Welford's online variance algorithm
  min: number;
  max: number;
}
