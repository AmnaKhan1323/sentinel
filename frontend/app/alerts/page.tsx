'use client';

import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useAlerts } from '@/hooks/useMetrics';
import AlertCard from '@/components/alerts/AlertCard';
import { FullPageSpinner } from '@/components/ui/Spinner';
import Button from '@/components/ui/Button';
import { acknowledgeAlert, resolveAlert } from '@/lib/api';
import { cn } from '@/lib/utils';
import { Bell, CheckCircle2, Filter } from 'lucide-react';
import type { AlertSeverity } from '@/types';

const severityFilters: { value: AlertSeverity | 'all'; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'critical', label: 'Critical' },
  { value: 'warning', label: 'Warning' },
  { value: 'info', label: 'Info' },
];

const ackFilters = [
  { value: 'all', label: 'All' },
  { value: 'false', label: 'Unacknowledged' },
  { value: 'true', label: 'Acknowledged' },
];

export default function AlertsPage() {
  const [severityFilter, setSeverityFilter] = useState<AlertSeverity | 'all'>('all');
  const [ackFilter, setAckFilter] = useState('all');

  const queryParams = {
    severity: severityFilter !== 'all' ? severityFilter : undefined,
    acknowledged: ackFilter !== 'all' ? ackFilter : undefined,
    limit: 50,
  };

  const { data, isLoading } = useAlerts(queryParams);
  const queryClient = useQueryClient();

  const ackMutation = useMutation({
    mutationFn: acknowledgeAlert,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['alerts'] }),
  });

  const resolveMutation = useMutation({
    mutationFn: resolveAlert,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['alerts'] }),
  });

  if (isLoading) return <FullPageSpinner />;

  const alerts = data?.data || [];

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Alerts</h1>
          <p className="text-sm text-sentinel-text-dim mt-1">
            {data?.total || 0} total alerts — monitor and manage infrastructure warnings
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex items-center gap-4 flex-wrap">
        {/* Severity */}
        <div className="flex items-center gap-1 bg-sentinel-card rounded-lg border border-sentinel-border p-1">
          {severityFilters.map((f) => (
            <button
              key={f.value}
              onClick={() => setSeverityFilter(f.value)}
              className={cn(
                'px-3 py-1.5 rounded-md text-xs font-medium transition-all',
                severityFilter === f.value
                  ? f.value === 'critical'
                    ? 'bg-severity-critical-bg text-severity-critical'
                    : f.value === 'warning'
                      ? 'bg-severity-warning-bg text-severity-warning'
                      : f.value === 'info'
                        ? 'bg-severity-info-bg text-severity-info'
                        : 'bg-sentinel-accent/10 text-sentinel-accent'
                  : 'text-sentinel-text-muted hover:text-sentinel-text'
              )}
            >
              {f.label}
            </button>
          ))}
        </div>

        {/* Acknowledged */}
        <div className="flex items-center gap-1 bg-sentinel-card rounded-lg border border-sentinel-border p-1">
          {ackFilters.map((f) => (
            <button
              key={f.value}
              onClick={() => setAckFilter(f.value)}
              className={cn(
                'px-3 py-1.5 rounded-md text-xs font-medium transition-all',
                ackFilter === f.value
                  ? 'bg-sentinel-accent/10 text-sentinel-accent'
                  : 'text-sentinel-text-muted hover:text-sentinel-text'
              )}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Alert list */}
      {alerts.length > 0 ? (
        <div className="space-y-3">
          {alerts.map((alert) => (
            <AlertCard
              key={alert.id}
              alert={alert}
              onAcknowledge={(id) => ackMutation.mutate(id)}
              onResolve={(id) => resolveMutation.mutate(id)}
            />
          ))}
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center py-20 text-sentinel-text-dim">
          <CheckCircle2 className="h-12 w-12 mb-3 text-status-healthy opacity-50" />
          <p className="text-sm font-medium">No alerts match your filters</p>
          <p className="text-xs mt-1">All systems are operating normally</p>
        </div>
      )}
    </div>
  );
}
