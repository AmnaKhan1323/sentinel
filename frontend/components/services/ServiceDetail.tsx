'use client';

import { useState } from 'react';
import StatusDot from '@/components/ui/StatusDot';
import Badge from '@/components/ui/Badge';
import Card, { CardHeader, CardTitle } from '@/components/ui/Card';
import LatencyChart from '@/components/dashboard/LatencyChart';
import PercentileGauge from '@/components/services/PercentileGauge';
import HealthTimeline from '@/components/services/HealthTimeline';
import { formatLatency, formatServiceName, timeAgo, cn } from '@/lib/utils';
import { usePercentiles, useServiceMetrics } from '@/hooks/useMetrics';
import type { ServiceDetail as ServiceDetailType } from '@/types';

interface ServiceDetailProps {
  service: ServiceDetailType;
}

const timeRanges = ['1h', '6h', '24h', '7d'] as const;

export default function ServiceDetail({ service }: ServiceDetailProps) {
  const [timeRange, setTimeRange] = useState<string>('1h');

  const { data: percentiles } = usePercentiles(service.id, 'latency', timeRange);
  const { data: metrics } = useServiceMetrics(service.id, undefined, timeRange);

  const latencyMetric = service.recent_metrics.find((m) => m.metric_type === 'latency');
  const cpuMetric = service.recent_metrics.find((m) => m.metric_type === 'cpu');
  const memoryMetric = service.recent_metrics.find((m) => m.metric_type === 'memory');
  const errorMetric = service.recent_metrics.find((m) => m.metric_type === 'error_rate');

  const lastP = percentiles?.[percentiles.length - 1];

  return (
    <div className="space-y-6">
      {/* Service header */}
      <Card>
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-4">
            <StatusDot status={service.status} size="lg" />
            <div>
              <h1 className="text-2xl font-bold text-white">
                {formatServiceName(service.name)}
              </h1>
              <p className="text-sm text-sentinel-text-dim mt-1">
                {service.host}:{service.port} · {service.environment} · {service.region}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <Badge variant="status" status={service.status}>
              {service.status}
            </Badge>
            {service.last_heartbeat && (
              <span className="text-xs text-sentinel-text-dim">
                Last heartbeat: {timeAgo(service.last_heartbeat)}
              </span>
            )}
          </div>
        </div>

        {/* Quick metrics */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mt-6">
          <div className="rounded-lg bg-sentinel-surface p-3 border border-sentinel-border">
            <p className="text-[10px] text-sentinel-text-dim uppercase tracking-wider">Avg Latency</p>
            <p className="text-lg font-mono font-bold text-sentinel-text mt-1">
              {latencyMetric ? formatLatency(latencyMetric.avg_value) : '—'}
            </p>
          </div>
          <div className="rounded-lg bg-sentinel-surface p-3 border border-sentinel-border">
            <p className="text-[10px] text-sentinel-text-dim uppercase tracking-wider">CPU</p>
            <p className="text-lg font-mono font-bold text-sentinel-text mt-1">
              {cpuMetric ? `${cpuMetric.avg_value.toFixed(1)}%` : '—'}
            </p>
          </div>
          <div className="rounded-lg bg-sentinel-surface p-3 border border-sentinel-border">
            <p className="text-[10px] text-sentinel-text-dim uppercase tracking-wider">Memory</p>
            <p className="text-lg font-mono font-bold text-sentinel-text mt-1">
              {memoryMetric ? `${memoryMetric.avg_value.toFixed(1)}%` : '—'}
            </p>
          </div>
          <div className="rounded-lg bg-sentinel-surface p-3 border border-sentinel-border">
            <p className="text-[10px] text-sentinel-text-dim uppercase tracking-wider">Error Rate</p>
            <p className={cn(
              'text-lg font-mono font-bold mt-1',
              errorMetric && errorMetric.avg_value > 5 ? 'text-status-down' :
              errorMetric && errorMetric.avg_value > 1 ? 'text-status-degraded' :
              'text-status-healthy'
            )}>
              {errorMetric ? `${errorMetric.avg_value.toFixed(2)}%` : '—'}
            </p>
          </div>
        </div>
      </Card>

      {/* Time range selector */}
      <div className="flex items-center gap-2">
        {timeRanges.map((range) => (
          <button
            key={range}
            onClick={() => setTimeRange(range)}
            className={cn(
              'px-3 py-1.5 rounded-lg text-xs font-medium transition-all',
              timeRange === range
                ? 'bg-sentinel-accent text-white'
                : 'bg-sentinel-card text-sentinel-text-muted hover:text-sentinel-text border border-sentinel-border'
            )}
          >
            {range}
          </button>
        ))}
      </div>

      {/* Percentile gauges */}
      {lastP && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <PercentileGauge label="p50 (Median)" value={lastP.p50} max={500} color="#22c55e" />
          <PercentileGauge label="p95" value={lastP.p95} max={1000} color="#f59e0b" />
          <PercentileGauge label="p99" value={lastP.p99} max={2000} color="#ef4444" />
        </div>
      )}

      {/* Latency chart */}
      {percentiles && percentiles.length > 0 && (
        <LatencyChart data={percentiles} title={`Latency — ${timeRange}`} height={350} />
      )}

      {/* Health timeline */}
      {service.health_checks.length > 0 && (
        <HealthTimeline checks={service.health_checks} />
      )}

      {/* Active alerts */}
      {service.active_alerts.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Active Alerts ({service.active_alerts.length})</CardTitle>
          </CardHeader>
          <div className="space-y-2">
            {service.active_alerts.map((alert) => (
              <div
                key={alert.id}
                className={cn(
                  'flex items-center justify-between p-3 rounded-lg border',
                  alert.severity === 'critical'
                    ? 'border-severity-critical/20 bg-severity-critical-bg'
                    : alert.severity === 'warning'
                      ? 'border-severity-warning/20 bg-severity-warning-bg'
                      : 'border-sentinel-border bg-sentinel-surface/30'
                )}
              >
                <div>
                  <Badge variant="severity" severity={alert.severity}>{alert.severity}</Badge>
                  <p className="text-sm text-sentinel-text mt-1">{alert.message}</p>
                </div>
                <span className="text-xs text-sentinel-text-dim">{timeAgo(alert.created_at)}</span>
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}
