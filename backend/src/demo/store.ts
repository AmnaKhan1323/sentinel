import { randomUUID } from 'crypto';
import { serviceSeeds } from '../database/seed';
import { calculatePercentile, roundTo } from '../utils/helpers';

/**
 * In-memory fallback store for demo mode (DEMO_MODE=true) when no database
 * is configured/reachable — e.g. a free-tier Render service with no Neon
 * DATABASE_URL. It serves exactly the row shapes the SQL routes return, so
 * the dashboard works unchanged. Data is synthetic, seeded on first use
 * (26 services, ~1h of backfilled metrics, sample alerts/rules/incidents)
 * and kept live by the in-process simulator calling `recordTick`.
 * Nothing persists across restarts — that is expected for the demo.
 */

export interface DemoProfile {
  name: string;
  baseLatency: number;
  latencyJitter: number;
  baseCpu: number;
  baseMemory: number;
  baseErrorRate: number;
  baseThroughput: number;
}

interface MetricPoint {
  time: number; // epoch ms
  service_id: string;
  metric_type: string;
  value: number;
  unit: string;
}

type Row = Record<string, any>;

const METRIC_UNITS: Record<string, string> = {
  latency: 'ms',
  cpu: '%',
  memory: '%',
  error_rate: '%',
  throughput: 'req/s',
  request_count: 'count',
};

const RANGE_MS: Record<string, number> = {
  '1h': 60 * 60 * 1000,
  '6h': 6 * 60 * 60 * 1000,
  '12h': 12 * 60 * 60 * 1000,
  '24h': 24 * 60 * 60 * 1000,
  '7d': 7 * 24 * 60 * 60 * 1000,
  '30d': 30 * 24 * 60 * 60 * 1000,
};

const BUCKET_MS: Record<string, number> = {
  '1h': 60 * 1000,
  '6h': 5 * 60 * 1000,
  '12h': 10 * 60 * 1000,
  '24h': 15 * 60 * 1000,
  '7d': 60 * 60 * 1000,
  '30d': 6 * 60 * 60 * 1000,
};

let enabled = false;

/** Turned on by bootstrap when demo mode has no usable database. */
export function setDemoStoreEnabled(value: boolean): void {
  enabled = value;
}

export function isDemoStoreEnabled(): boolean {
  return enabled;
}

function jitter(base: number, spread: number): number {
  return Math.max(0, base + (Math.random() * 2 - 1) * spread);
}

export class DemoStore {
  private seeded = false;
  private services: Row[] = [];
  private metrics: MetricPoint[] = [];
  private healthChecks: Row[] = [];
  private alerts: Row[] = [];
  private alertRules: Row[] = [];
  private incidents: Row[] = [];
  private latest = new Map<string, Record<string, number>>();
  private tickCounts = new Map<string, number>();

  /** Idempotent. Pass simulator profiles for realistic backfilled history. */
  ensureSeeded(profiles?: DemoProfile[]): void {
    if (this.seeded) return;
    this.seeded = true;

    const now = Date.now();
    const profileByName = new Map((profiles || []).map((p) => [p.name, p]));

    this.services = serviceSeeds.map((seed, i) => ({
      // Deterministic, UUID-shaped ids so URLs are stable across restarts.
      id: `00000000-0000-4000-8000-${String(i + 1).padStart(12, '0')}`,
      name: seed.name,
      host: seed.host,
      port: seed.port,
      status: 'healthy',
      environment: seed.environment,
      region: seed.region,
      last_heartbeat: new Date(now).toISOString(),
      created_at: new Date(now - 30 * 24 * 60 * 60 * 1000).toISOString(),
      updated_at: new Date(now).toISOString(),
    }));

    // Backfill 60 minutes of metrics (1 point/minute/type) + health checks
    // so charts and percentiles are populated on first page load.
    for (const [i, service] of this.services.entries()) {
      const profile = profileByName.get(service.name);
      const base = {
        latency: profile?.baseLatency ?? 30 + ((i * 37) % 180),
        cpu: profile?.baseCpu ?? 15 + ((i * 13) % 55),
        memory: profile?.baseMemory ?? 25 + ((i * 11) % 55),
        error_rate: profile?.baseErrorRate ?? 0.2 + ((i * 7) % 10) / 10,
        throughput: profile?.baseThroughput ?? 300 + ((i * 613) % 5000),
      };
      for (let minute = 60; minute >= 0; minute--) {
        const time = now - minute * 60 * 1000;
        const values: Record<string, number> = {
          latency: roundTo(jitter(base.latency, profile?.latencyJitter ?? base.latency * 0.3), 2),
          cpu: roundTo(Math.min(100, jitter(base.cpu, 8)), 2),
          memory: roundTo(Math.min(100, jitter(base.memory, 5)), 2),
          error_rate: roundTo(jitter(base.error_rate, 0.4), 2),
          throughput: roundTo(jitter(base.throughput, base.throughput * 0.15), 2),
          request_count: Math.floor(jitter(base.throughput * 0.5, 50)),
        };
        for (const [metric_type, value] of Object.entries(values)) {
          this.metrics.push({
            time,
            service_id: service.id,
            metric_type,
            value,
            unit: METRIC_UNITS[metric_type],
          });
        }
        if (minute === 0) this.latest.set(service.id, values);
      }
      for (let check = 20; check >= 1; check--) {
        this.healthChecks.push({
          id: randomUUID(),
          service_id: service.id,
          status: 'healthy',
          response_time_ms: roundTo(jitter(base.latency, 20), 2),
          error_message: null,
          checked_at: new Date(now - check * 30 * 1000).toISOString(),
        });
      }
    }

    const byName = (name: string) => this.services.find((s) => s.name === name)!;
    const minutesAgo = (m: number) => new Date(now - m * 60 * 1000).toISOString();

    this.alerts = [
      {
        id: randomUUID(), service_id: byName('payment-service').id,
        service_name: 'payment-service', alert_type: 'latency_spike',
        severity: 'warning', message: 'payment-service p95 latency above 500ms threshold',
        metric_value: 612.4, threshold: 500, acknowledged: false,
        acknowledged_by: null, created_at: minutesAgo(18), resolved_at: null,
      },
      {
        id: randomUUID(), service_id: byName('email-service').id,
        service_name: 'email-service', alert_type: 'error_rate',
        severity: 'critical', message: 'email-service error rate above 5% threshold',
        metric_value: 6.8, threshold: 5, acknowledged: false,
        acknowledged_by: null, created_at: minutesAgo(42), resolved_at: null,
      },
      {
        id: randomUUID(), service_id: byName('search-service').id,
        service_name: 'search-service', alert_type: 'status_change',
        severity: 'info', message: 'Service search-service status changed: degraded → healthy',
        metric_value: 54.2, threshold: null, acknowledged: true,
        acknowledged_by: 'dashboard-user', created_at: minutesAgo(95),
        resolved_at: minutesAgo(90),
      },
    ];

    for (const name of ['api-gateway', 'auth-service', 'payment-service', 'order-service']) {
      const service = byName(name);
      for (const rule of [
        { metric_type: 'latency', condition: '>', threshold: 500, severity: 'warning', cooldown_minutes: 5 },
        { metric_type: 'latency', condition: '>', threshold: 1000, severity: 'critical', cooldown_minutes: 2 },
        { metric_type: 'error_rate', condition: '>', threshold: 5, severity: 'critical', cooldown_minutes: 3 },
      ]) {
        this.alertRules.push({
          id: randomUUID(), service_id: service.id, service_name: name,
          ...rule, enabled: true, created_at: minutesAgo(60 * 24),
        });
      }
    }

    this.incidents = [
      {
        id: randomUUID(), title: 'Elevated latency on payment-service',
        description: 'p95 latency spiking during peak checkout traffic; investigating downstream bank API.',
        severity: 'warning', status: 'investigating',
        services: [byName('payment-service').id, byName('order-service').id],
        started_at: minutesAgo(25), resolved_at: null, created_at: minutesAgo(25),
      },
      {
        id: randomUUID(), title: 'Email delivery delays',
        description: 'SMTP provider throttling; queue draining, monitoring recovery.',
        severity: 'critical', status: 'monitoring',
        services: [byName('email-service').id, byName('notification-service').id],
        started_at: minutesAgo(130), resolved_at: null, created_at: minutesAgo(130),
      },
      {
        id: randomUUID(), title: 'Search index lag',
        description: 'Indexing pipeline fell behind after a deploy; caught up and resolved.',
        severity: 'info', status: 'resolved',
        services: [byName('search-service').id],
        started_at: minutesAgo(60 * 26), resolved_at: minutesAgo(60 * 25),
        created_at: minutesAgo(60 * 26),
      },
    ];
  }

  serviceIdByName(): Map<string, string> {
    this.ensureSeeded();
    return new Map(this.services.map((s) => [s.name, s.id]));
  }

  /** Called by the simulator on every tick in in-memory mode. */
  recordTick(
    serviceName: string,
    status: string,
    values: Record<string, number>,
    now: Date = new Date()
  ): void {
    this.ensureSeeded();
    const service = this.services.find((s) => s.name === serviceName);
    if (!service) return;

    const previousStatus = service.status;
    service.status = status;
    service.last_heartbeat = now.toISOString();
    service.updated_at = now.toISOString();
    this.latest.set(service.id, { ...values });

    for (const [metric_type, value] of Object.entries(values)) {
      this.metrics.push({
        time: now.getTime(),
        service_id: service.id,
        metric_type,
        value,
        unit: METRIC_UNITS[metric_type] || '',
      });
    }
    // Keep ~3h of history; prune occasionally instead of every tick.
    if (this.metrics.length > 120000) {
      const cutoff = now.getTime() - 3 * 60 * 60 * 1000;
      this.metrics = this.metrics.filter((m) => m.time >= cutoff);
    }

    const ticks = (this.tickCounts.get(service.id) || 0) + 1;
    this.tickCounts.set(service.id, ticks);
    if (ticks % 15 === 1) {
      this.healthChecks.push({
        id: randomUUID(),
        service_id: service.id,
        status,
        response_time_ms: values.latency ?? null,
        error_message: status === 'down' ? 'Simulated outage (demo mode)' : null,
        checked_at: now.toISOString(),
      });
      if (this.healthChecks.length > 5000) {
        this.healthChecks = this.healthChecks.slice(-5000);
      }
    }

    if (previousStatus !== status && previousStatus !== 'unknown') {
      const severity = status === 'down' ? 'critical' : status === 'degraded' ? 'warning' : 'info';
      this.alerts.unshift({
        id: randomUUID(),
        service_id: service.id,
        service_name: service.name,
        alert_type: 'status_change',
        severity,
        message: `Service ${service.name} status changed: ${previousStatus} → ${status}`,
        metric_value: values.latency ?? null,
        threshold: null,
        acknowledged: false,
        acknowledged_by: null,
        created_at: now.toISOString(),
        resolved_at: null,
      });
      this.alerts = this.alerts.slice(0, 200);
    }
  }

  /** Accept an ingested metric point (POST /api/metrics/ingest in demo). */
  ingestMetric(serviceId: string, metricType: string, value: number): boolean {
    this.ensureSeeded();
    const service = this.services.find((s) => s.id === serviceId);
    if (!service) return false;
    this.metrics.push({
      time: Date.now(), service_id: serviceId, metric_type: metricType,
      value, unit: METRIC_UNITS[metricType] || '',
    });
    const latest = this.latest.get(serviceId) || {};
    latest[metricType] = value;
    this.latest.set(serviceId, latest);
    return true;
  }

  // ── Dashboard / metrics ──────────────────────────────────

  getDashboardStats(): Row {
    this.ensureSeeded();
    const now = Date.now();
    const recentLatency = this.metrics.filter(
      (m) => m.metric_type === 'latency' && m.time > now - 5 * 60 * 1000
    );
    const recentThroughput = this.metrics.filter(
      (m) => m.metric_type === 'throughput' && m.time > now - 60 * 1000
    );
    const avg = (points: MetricPoint[]) =>
      points.length ? points.reduce((sum, m) => sum + m.value, 0) / points.length : 0;
    return {
      total_services: this.services.length,
      healthy_count: this.services.filter((s) => s.status === 'healthy').length,
      degraded_count: this.services.filter((s) => s.status === 'degraded').length,
      down_count: this.services.filter((s) => s.status === 'down').length,
      avg_latency: roundTo(avg(recentLatency), 2),
      total_requests: recentLatency.length,
      throughput: roundTo(avg(recentThroughput), 2),
      active_alerts: this.alerts.filter((a) => !a.acknowledged && !a.resolved_at).length,
      active_incidents: this.incidents.filter((i) => i.status !== 'resolved').length,
    };
  }

  getServiceOverview(): Row[] {
    this.ensureSeeded();
    const now = Date.now();
    return [...this.services]
      .sort((a, b) => a.name.localeCompare(b.name))
      .map((service) => {
        const latest = this.latest.get(service.id) || {};
        const requestCount = this.metrics
          .filter(
            (m) =>
              m.service_id === service.id &&
              m.metric_type === 'request_count' &&
              m.time > now - 5 * 60 * 1000
          )
          .reduce((sum, m) => sum + m.value, 0);
        const checks = this.healthChecks.filter((h) => h.service_id === service.id);
        const uptime = checks.length
          ? (checks.filter((h) => h.status === 'healthy').length / checks.length) * 100
          : 100;
        return {
          ...service,
          avg_latency: roundTo(latest.latency || 0, 2),
          error_rate: roundTo(latest.error_rate || 0, 2),
          request_count: Math.round(requestCount),
          uptime_percentage: roundTo(uptime, 2),
        };
      });
  }

  getServiceMetrics(serviceId: string, metricType?: string, range = '1h'): Row[] {
    this.ensureSeeded();
    const cutoff = Date.now() - (RANGE_MS[range] || RANGE_MS['1h']);
    const bucketMs = BUCKET_MS[range] || BUCKET_MS['1h'];
    const groups = new Map<string, MetricPoint[]>();
    for (const point of this.metrics) {
      if (point.service_id !== serviceId || point.time <= cutoff) continue;
      if (metricType && point.metric_type !== metricType) continue;
      const bucket = Math.floor(point.time / bucketMs) * bucketMs;
      const key = `${bucket}:${point.metric_type}`;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key)!.push(point);
    }
    return [...groups.entries()]
      .map(([key, points]) => {
        const [bucket, type] = key.split(':');
        const values = points.map((p) => p.value);
        return {
          time: new Date(Number(bucket)).toISOString(),
          metric_type: type,
          avg_value: roundTo(values.reduce((a, b) => a + b, 0) / values.length, 2),
          min_value: roundTo(Math.min(...values), 2),
          max_value: roundTo(Math.max(...values), 2),
          sample_count: values.length,
        };
      })
      .sort((a, b) => a.time.localeCompare(b.time));
  }

  getPercentiles(serviceId: string, metricType = 'latency', range = '1h'): Row[] {
    this.ensureSeeded();
    const cutoff = Date.now() - (RANGE_MS[range] || RANGE_MS['1h']);
    const bucketMs = BUCKET_MS[range] || BUCKET_MS['1h'];
    const groups = new Map<number, number[]>();
    for (const point of this.metrics) {
      if (
        point.service_id !== serviceId ||
        point.metric_type !== metricType ||
        point.time <= cutoff
      ) {
        continue;
      }
      const bucket = Math.floor(point.time / bucketMs) * bucketMs;
      if (!groups.has(bucket)) groups.set(bucket, []);
      groups.get(bucket)!.push(point.value);
    }
    return [...groups.entries()]
      .sort(([a], [b]) => a - b)
      .map(([bucket, values]) => {
        const sorted = [...values].sort((a, b) => a - b);
        return {
          time: new Date(bucket).toISOString(),
          p50: roundTo(calculatePercentile(sorted, 50), 2),
          p95: roundTo(calculatePercentile(sorted, 95), 2),
          p99: roundTo(calculatePercentile(sorted, 99), 2),
        };
      });
  }

  // ── Services ─────────────────────────────────────────────

  listServices(): Row[] {
    this.ensureSeeded();
    return [...this.services].sort((a, b) => a.name.localeCompare(b.name));
  }

  getServiceDetail(id: string): Row | null {
    this.ensureSeeded();
    const service = this.services.find((s) => s.id === id);
    if (!service) return null;
    const cutoff = Date.now() - 5 * 60 * 1000;
    const byType = new Map<string, number[]>();
    for (const point of this.metrics) {
      if (point.service_id !== id || point.time <= cutoff) continue;
      if (!byType.has(point.metric_type)) byType.set(point.metric_type, []);
      byType.get(point.metric_type)!.push(point.value);
    }
    return {
      ...service,
      health_checks: this.healthChecks
        .filter((h) => h.service_id === id)
        .sort((a, b) => b.checked_at.localeCompare(a.checked_at))
        .slice(0, 20),
      recent_metrics: [...byType.entries()].map(([metric_type, values]) => ({
        time: new Date().toISOString(),
        metric_type,
        avg_value: roundTo(values.reduce((a, b) => a + b, 0) / values.length, 2),
        min_value: roundTo(Math.min(...values), 2),
        max_value: roundTo(Math.max(...values), 2),
        sample_count: values.length,
      })),
      active_alerts: this.alerts
        .filter((a) => a.service_id === id && !a.resolved_at)
        .slice(0, 10),
    };
  }

  /** Returns null when a service with that name already exists. */
  createService(body: Row): Row | null {
    this.ensureSeeded();
    if (this.services.some((s) => s.name === body.name)) return null;
    const now = new Date().toISOString();
    const service = {
      id: randomUUID(),
      name: body.name,
      host: body.host,
      port: body.port,
      status: 'unknown',
      environment: body.environment || 'production',
      region: body.region || 'us-east-1',
      last_heartbeat: null,
      created_at: now,
      updated_at: now,
    };
    this.services.push(service);
    return service;
  }

  updateService(id: string, body: Row): Row | null {
    this.ensureSeeded();
    const service = this.services.find((s) => s.id === id);
    if (!service) return null;
    for (const field of ['name', 'host', 'port', 'environment', 'region']) {
      if (body[field] !== undefined && body[field] !== null) service[field] = body[field];
    }
    service.updated_at = new Date().toISOString();
    return service;
  }

  deleteService(id: string): boolean {
    this.ensureSeeded();
    const before = this.services.length;
    this.services = this.services.filter((s) => s.id !== id);
    return this.services.length < before;
  }

  getHealthHistory(id: string, limit = 50, offset = 0): Row[] {
    this.ensureSeeded();
    return this.healthChecks
      .filter((h) => h.service_id === id)
      .sort((a, b) => b.checked_at.localeCompare(a.checked_at))
      .slice(offset, offset + limit);
  }

  // ── Alerts & rules ───────────────────────────────────────

  listAlerts(filters: Row): { data: Row[]; total: number } {
    this.ensureSeeded();
    let rows = [...this.alerts].sort((a, b) => b.created_at.localeCompare(a.created_at));
    if (filters.severity) rows = rows.filter((a) => a.severity === filters.severity);
    if (filters.acknowledged !== undefined) {
      rows = rows.filter((a) => a.acknowledged === (filters.acknowledged === 'true'));
    }
    if (filters.service_id) rows = rows.filter((a) => a.service_id === filters.service_id);
    if (filters.start_date) rows = rows.filter((a) => a.created_at >= filters.start_date);
    if (filters.end_date) rows = rows.filter((a) => a.created_at <= filters.end_date);
    const total = rows.length;
    const offset = parseInt(filters.offset as string) || 0;
    const limit = parseInt(filters.limit as string) || 50;
    return { data: rows.slice(offset, offset + limit), total };
  }

  getAlert(id: string): Row | null {
    this.ensureSeeded();
    return this.alerts.find((a) => a.id === id) || null;
  }

  acknowledgeAlert(id: string, by: string): Row | null {
    const alert = this.getAlert(id);
    if (!alert) return null;
    alert.acknowledged = true;
    alert.acknowledged_by = by;
    return alert;
  }

  resolveAlert(id: string): Row | null {
    const alert = this.getAlert(id);
    if (!alert) return null;
    alert.resolved_at = new Date().toISOString();
    alert.acknowledged = true;
    return alert;
  }

  listAlertRules(): Row[] {
    this.ensureSeeded();
    return [...this.alertRules].sort((a, b) => b.created_at.localeCompare(a.created_at));
  }

  createAlertRule(body: Row): Row {
    this.ensureSeeded();
    const service = this.services.find((s) => s.id === body.service_id);
    const rule = {
      id: randomUUID(),
      service_id: body.service_id || null,
      service_name: service?.name ?? null,
      metric_type: body.metric_type,
      condition: body.condition || '>',
      threshold: body.threshold,
      severity: body.severity || 'warning',
      cooldown_minutes: body.cooldown_minutes || 5,
      enabled: true,
      created_at: new Date().toISOString(),
    };
    this.alertRules.unshift(rule);
    return rule;
  }

  updateAlertRule(id: string, body: Row): Row | null {
    this.ensureSeeded();
    const rule = this.alertRules.find((r) => r.id === id);
    if (!rule) return null;
    for (const field of ['metric_type', 'condition', 'threshold', 'severity', 'cooldown_minutes', 'enabled']) {
      if (body[field] !== undefined && body[field] !== null) rule[field] = body[field];
    }
    return rule;
  }

  deleteAlertRule(id: string): boolean {
    this.ensureSeeded();
    const before = this.alertRules.length;
    this.alertRules = this.alertRules.filter((r) => r.id !== id);
    return this.alertRules.length < before;
  }

  // ── Incidents ────────────────────────────────────────────

  listIncidents(filters: Row): { data: Row[]; total: number } {
    this.ensureSeeded();
    let rows = [...this.incidents].sort((a, b) => b.started_at.localeCompare(a.started_at));
    if (filters.status) rows = rows.filter((i) => i.status === filters.status);
    if (filters.severity) rows = rows.filter((i) => i.severity === filters.severity);
    const total = rows.length;
    const offset = parseInt(filters.offset as string) || 0;
    const limit = parseInt(filters.limit as string) || 50;
    return { data: rows.slice(offset, offset + limit), total };
  }

  getIncident(id: string): Row | null {
    this.ensureSeeded();
    const incident = this.incidents.find((i) => i.id === id);
    if (!incident) return null;
    return {
      ...incident,
      related_alerts: this.alerts.filter(
        (a) =>
          (incident.services || []).includes(a.service_id) &&
          a.created_at >= incident.started_at
      ),
    };
  }

  createIncident(body: Row): Row {
    this.ensureSeeded();
    const now = new Date().toISOString();
    const incident = {
      id: randomUUID(),
      title: body.title,
      description: body.description || null,
      severity: body.severity || 'warning',
      status: 'investigating',
      services: body.services || [],
      started_at: now,
      resolved_at: null,
      created_at: now,
    };
    this.incidents.unshift(incident);
    return incident;
  }

  updateIncident(id: string, body: Row): Row | null {
    this.ensureSeeded();
    const incident = this.incidents.find((i) => i.id === id);
    if (!incident) return null;
    for (const field of ['title', 'description', 'severity', 'status', 'services']) {
      if (body[field] !== undefined && body[field] !== null) incident[field] = body[field];
    }
    if (body.status === 'resolved') incident.resolved_at = new Date().toISOString();
    return incident;
  }

  deleteIncident(id: string): boolean {
    this.ensureSeeded();
    const before = this.incidents.length;
    this.incidents = this.incidents.filter((i) => i.id !== id);
    return this.incidents.length < before;
  }
}

export const demoStore = new DemoStore();
