'use client';

import { motion } from 'framer-motion';
import {
  Server,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Timer,
  Zap,
  Bell,
  ShieldAlert,
} from 'lucide-react';
import type { DashboardStats } from '@/types';
import { formatLatency, formatThroughput, formatNumber } from '@/lib/utils';

interface StatsBarProps {
  stats: DashboardStats;
}

export default function StatsBar({ stats }: StatsBarProps) {
  const statItems = [
    {
      label: 'Total Services',
      value: stats.total_services,
      formatted: stats.total_services.toString(),
      icon: Server,
      color: 'text-sentinel-accent',
      bgColor: 'bg-sentinel-accent/10',
    },
    {
      label: 'Healthy',
      value: stats.healthy_count,
      formatted: stats.healthy_count.toString(),
      icon: CheckCircle2,
      color: 'text-status-healthy',
      bgColor: 'bg-status-healthy-bg',
    },
    {
      label: 'Degraded',
      value: stats.degraded_count,
      formatted: stats.degraded_count.toString(),
      icon: AlertTriangle,
      color: 'text-status-degraded',
      bgColor: 'bg-status-degraded-bg',
    },
    {
      label: 'Down',
      value: stats.down_count,
      formatted: stats.down_count.toString(),
      icon: XCircle,
      color: 'text-status-down',
      bgColor: 'bg-status-down-bg',
    },
    {
      label: 'Avg Latency',
      value: stats.avg_latency,
      formatted: formatLatency(stats.avg_latency),
      icon: Timer,
      color: 'text-chart-p95',
      bgColor: 'bg-yellow-500/10',
    },
    {
      label: 'Throughput',
      value: stats.throughput,
      formatted: formatThroughput(stats.throughput),
      icon: Zap,
      color: 'text-chart-throughput',
      bgColor: 'bg-purple-500/10',
    },
    {
      label: 'Active Alerts',
      value: stats.active_alerts,
      formatted: stats.active_alerts.toString(),
      icon: Bell,
      color: stats.active_alerts > 0 ? 'text-severity-warning' : 'text-sentinel-text-muted',
      bgColor: stats.active_alerts > 0 ? 'bg-severity-warning-bg' : 'bg-sentinel-card',
    },
    {
      label: 'Incidents',
      value: stats.active_incidents,
      formatted: stats.active_incidents.toString(),
      icon: ShieldAlert,
      color: stats.active_incidents > 0 ? 'text-severity-critical' : 'text-sentinel-text-muted',
      bgColor: stats.active_incidents > 0 ? 'bg-severity-critical-bg' : 'bg-sentinel-card',
    },
  ];

  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
      {statItems.map((item, index) => {
        const Icon = item.icon;
        return (
          <motion.div
            key={item.label}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: index * 0.05, duration: 0.3 }}
            className="rounded-xl border border-sentinel-border bg-sentinel-card/80 backdrop-blur-sm p-4 hover:border-sentinel-border-light transition-all duration-200"
          >
            <div className="flex items-center gap-2 mb-2">
              <div className={`p-1.5 rounded-md ${item.bgColor}`}>
                <Icon className={`h-3.5 w-3.5 ${item.color}`} />
              </div>
            </div>
            <motion.p
              key={item.value}
              initial={{ opacity: 0, y: 5 }}
              animate={{ opacity: 1, y: 0 }}
              className={`text-xl font-bold font-mono ${item.color}`}
            >
              {item.formatted}
            </motion.p>
            <p className="text-[11px] text-sentinel-text-dim mt-0.5 uppercase tracking-wider">
              {item.label}
            </p>
          </motion.div>
        );
      })}
    </div>
  );
}
