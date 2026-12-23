'use client';

import { useDashboardStats, useServiceOverview, useAlerts } from '@/hooks/useMetrics';
import { useSocket } from '@/hooks/useSocket';
import StatsBar from '@/components/dashboard/StatsBar';
import ServiceGrid from '@/components/dashboard/ServiceGrid';
import LatencyChart from '@/components/dashboard/LatencyChart';
import AlertsFeed from '@/components/dashboard/AlertsFeed';
import ThroughputChart from '@/components/dashboard/ThroughputChart';
import { FullPageSpinner } from '@/components/ui/Spinner';
import Card, { CardHeader, CardTitle } from '@/components/ui/Card';
import type { DashboardStats, PercentileData, ThroughputPoint } from '@/types';
import { useDashboardStore } from '@/store/dashboardStore';
import { useMemo } from 'react';

export default function DashboardPage() {
  useSocket();

  const { data: stats, isLoading: statsLoading, isError: statsError, refetch: refetchStats } = useDashboardStats();
  const { data: services, isLoading: servicesLoading, refetch: refetchServices } = useServiceOverview();
  const { data: alertsData, refetch: refetchAlerts } = useAlerts({ limit: 20 });

  const latencyHistory = useDashboardStore((s) => s.latencyHistory);

  // Build aggregated latency chart from live data
  const aggregatedPercentiles = useMemo<PercentileData[]>(() => {
    if (latencyHistory.size === 0) return [];

    const timeMap = new Map<string, number[]>();

    latencyHistory.forEach((history) => {
      history.forEach((point) => {
        const key = point.time.slice(0, 16); // bucket by minute
        if (!timeMap.has(key)) timeMap.set(key, []);
        timeMap.get(key)!.push(point.value);
      });
    });

    return Array.from(timeMap.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(-30)
      .map(([time, values]) => {
        const sorted = [...values].sort((a, b) => a - b);
        const p = (pct: number) => {
          const idx = Math.floor(pct * (sorted.length - 1));
          return sorted[idx] || 0;
        };
        return { time, p50: p(0.5), p95: p(0.95), p99: p(0.99) };
      });
  }, [latencyHistory]);

  // Build throughput data from store
  const throughputData = useMemo<ThroughputPoint[]>(() => {
    const recentMetrics = useDashboardStore.getState().recentMetrics;
    const points: ThroughputPoint[] = [];
    recentMetrics.forEach((m) => {
      if (m.throughput > 0) {
        points.push({ time: new Date().toISOString(), value: m.throughput });
      }
    });
    return points.slice(-30);
  }, [latencyHistory]);

  const retryAll = () => {
    void refetchStats();
    void refetchServices();
    void refetchAlerts();
  };

  if (statsLoading && servicesLoading) return <FullPageSpinner onRetry={retryAll} />;

  if (statsError && !stats && !services) {
    return (
      <div className="flex items-center justify-center min-h-[400px] px-4">
        <div className="text-center max-w-md space-y-3">
          <h1 className="text-xl font-bold text-white">Demo server is waking up</h1>
          <p className="text-sm text-sentinel-text-muted">
            The free-tier backend sleeps when idle and can take up to a minute to
            start. This page retries automatically — or tap below to try again now.
          </p>
          <button
            onClick={retryAll}
            className="px-4 py-2 rounded-lg bg-sentinel-accent/10 border border-sentinel-accent/30 text-sm font-medium text-sentinel-accent hover:bg-sentinel-accent/20 transition-colors"
          >
            Retry now
          </button>
        </div>
      </div>
    );
  }

  const fallbackStats: DashboardStats = {
    total_services: 0,
    healthy_count: 0,
    degraded_count: 0,
    down_count: 0,
    avg_latency: 0,
    total_requests: 0,
    throughput: 0,
    active_alerts: 0,
    active_incidents: 0,
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Page header */}
      <div>
        <h1 className="text-2xl font-bold text-white">Dashboard</h1>
        <p className="text-sm text-sentinel-text-dim mt-1">
          Real-time infrastructure overview — {stats?.total_services || 0} services monitored
        </p>
      </div>

      {/* Stats bar */}
      <StatsBar stats={stats || fallbackStats} />

      {/* Main content grid */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Charts - 2 columns */}
        <div className="xl:col-span-2 space-y-6">
          {aggregatedPercentiles.length > 0 ? (
            <LatencyChart data={aggregatedPercentiles} title="Global Latency Percentiles (Live)" />
          ) : (
            <Card>
              <CardHeader>
                <CardTitle>Global Latency Percentiles</CardTitle>
              </CardHeader>
              <div className="flex items-center justify-center h-[300px] text-sentinel-text-dim text-sm">
                Waiting for live data...
              </div>
            </Card>
          )}

          {throughputData.length > 0 && (
            <ThroughputChart data={throughputData} title="Aggregate Throughput (Live)" />
          )}
        </div>

        {/* Alerts feed - 1 column */}
        <div>
          <AlertsFeed alerts={alertsData?.data || []} maxItems={10} />
        </div>
      </div>

      {/* Service grid */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-white">Service Status</h2>
          <span className="text-xs text-sentinel-text-dim">
            {services?.length || 0} services
          </span>
        </div>
        {services ? (
          <ServiceGrid services={services} />
        ) : (
          <div className="text-center py-12 text-sentinel-text-dim">
            No services loaded yet
          </div>
        )}
      </div>
    </div>
  );
}
