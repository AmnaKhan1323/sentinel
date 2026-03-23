import axios from 'axios';
import type {
  ApiResponse,
  DashboardStats,
  ServiceOverview,
  ServiceDetail,
  PercentileData,
  MetricAggregation,
  Alert,
  AlertRule,
  Incident,
} from '@/types';

const api = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000',
  timeout: 15000,
  headers: { 'Content-Type': 'application/json' },
});

// ── Dashboard ─────────────────────────────────────────────
export async function fetchDashboardStats(): Promise<DashboardStats> {
  const { data } = await api.get<ApiResponse<DashboardStats>>('/api/metrics/dashboard/stats');
  return data.data;
}

export async function fetchServiceOverview(): Promise<ServiceOverview[]> {
  const { data } = await api.get<ApiResponse<ServiceOverview[]>>('/api/metrics/dashboard/overview');
  return data.data;
}

// ── Services ──────────────────────────────────────────────
export async function fetchServices(): Promise<ServiceOverview[]> {
  const { data } = await api.get<{ data: ServiceOverview[]; total: number }>('/api/services');
  return data.data;
}

export async function fetchServiceDetail(id: string): Promise<ServiceDetail> {
  const { data } = await api.get<ApiResponse<ServiceDetail>>(`/api/services/${id}`);
  return data.data;
}

// ── Metrics ───────────────────────────────────────────────
export async function fetchServiceMetrics(
  serviceId: string,
  type?: string,
  range: string = '1h'
): Promise<MetricAggregation[]> {
  const params = new URLSearchParams({ range });
  if (type) params.append('type', type);
  const { data } = await api.get<ApiResponse<MetricAggregation[]>>(
    `/api/metrics/services/${serviceId}/metrics?${params}`
  );
  return data.data;
}

export async function fetchPercentiles(
  serviceId: string,
  metric: string = 'latency',
  range: string = '1h'
): Promise<PercentileData[]> {
  const { data } = await api.get<ApiResponse<PercentileData[]>>(
    `/api/metrics/services/${serviceId}/percentiles?metric=${metric}&range=${range}`
  );
  return data.data;
}

// ── Alerts ────────────────────────────────────────────────
export async function fetchAlerts(params?: {
  severity?: string;
  acknowledged?: string;
  service_id?: string;
  limit?: number;
  offset?: number;
}): Promise<{ data: Alert[]; total: number }> {
  const { data } = await api.get<{ data: Alert[]; total: number }>('/api/alerts', { params });
  return data;
}

export async function acknowledgeAlert(id: string): Promise<Alert> {
  const { data } = await api.put<ApiResponse<Alert>>(`/api/alerts/${id}/acknowledge`, {
    acknowledged_by: 'dashboard-user',
  });
  return data.data;
}

export async function resolveAlert(id: string): Promise<Alert> {
  const { data } = await api.put<ApiResponse<Alert>>(`/api/alerts/${id}/resolve`);
  return data.data;
}

// ── Alert Rules ───────────────────────────────────────────
export async function fetchAlertRules(): Promise<AlertRule[]> {
  const { data } = await api.get<ApiResponse<AlertRule[]>>('/api/alerts/rules/list');
  return data.data;
}

export async function createAlertRule(rule: {
  service_id?: string;
  metric_type: string;
  condition: string;
  threshold: number;
  severity: string;
  cooldown_minutes: number;
}): Promise<AlertRule> {
  const { data } = await api.post<ApiResponse<AlertRule>>('/api/alerts/rules', rule);
  return data.data;
}

export async function deleteAlertRule(id: string): Promise<void> {
  await api.delete(`/api/alerts/rules/${id}`);
}

// ── Incidents ─────────────────────────────────────────────
export async function fetchIncidents(params?: {
  status?: string;
  severity?: string;
  limit?: number;
}): Promise<{ data: Incident[]; total: number }> {
  const { data } = await api.get<{ data: Incident[]; total: number }>('/api/incidents', { params });
  return data;
}

export async function fetchIncidentDetail(id: string): Promise<Incident> {
  const { data } = await api.get<ApiResponse<Incident>>(`/api/incidents/${id}`);
  return data.data;
}

export async function createIncident(incident: {
  title: string;
  description?: string;
  severity: string;
  services?: string[];
}): Promise<Incident> {
  const { data } = await api.post<ApiResponse<Incident>>('/api/incidents', incident);
  return data.data;
}

export async function updateIncident(
  id: string,
  updates: { status?: string; title?: string; description?: string }
): Promise<Incident> {
  const { data } = await api.put<ApiResponse<Incident>>(`/api/incidents/${id}`, updates);
  return data.data;
}

export default api;
