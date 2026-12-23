'use client';

import { useState } from 'react';
import Card, { CardHeader, CardTitle } from '@/components/ui/Card';
import Button from '@/components/ui/Button';
import { cn } from '@/lib/utils';
import type { AlertSeverity, AlertCondition, ServiceOverview } from '@/types';

interface AlertRuleFormProps {
  services?: ServiceOverview[];
  onSubmit: (rule: {
    service_id?: string;
    metric_type: string;
    condition: string;
    threshold: number;
    severity: string;
    cooldown_minutes: number;
  }) => void;
  onCancel: () => void;
}

const metricTypes = ['latency', 'cpu', 'memory', 'error_rate', 'throughput'];
const conditions: { value: AlertCondition; label: string }[] = [
  { value: '>', label: 'Greater than' },
  { value: '<', label: 'Less than' },
  { value: '>=', label: 'Greater or equal' },
  { value: '<=', label: 'Less or equal' },
  { value: '==', label: 'Equal to' },
];
const severities: AlertSeverity[] = ['critical', 'warning', 'info'];

export default function AlertRuleForm({ services, onSubmit, onCancel }: AlertRuleFormProps) {
  const [serviceId, setServiceId] = useState<string>('');
  const [metricType, setMetricType] = useState<string>('latency');
  const [condition, setCondition] = useState<string>('>');
  const [threshold, setThreshold] = useState<number>(500);
  const [severity, setSeverity] = useState<string>('warning');
  const [cooldown, setCooldown] = useState<number>(5);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit({
      service_id: serviceId || undefined,
      metric_type: metricType,
      condition,
      threshold,
      severity,
      cooldown_minutes: cooldown,
    });
  };

  const inputStyles =
    'w-full h-10 px-3 rounded-lg bg-sentinel-surface border border-sentinel-border text-sm text-sentinel-text focus:outline-none focus:ring-2 focus:ring-sentinel-accent/40 focus:border-sentinel-accent/40 transition-all';

  const labelStyles = 'block text-xs font-medium text-sentinel-text-muted uppercase tracking-wider mb-1.5';

  return (
    <Card>
      <CardHeader>
        <CardTitle>New Alert Rule</CardTitle>
      </CardHeader>

      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Service */}
        <div>
          <label className={labelStyles}>Service (optional — leave blank for all)</label>
          <select value={serviceId} onChange={(e) => setServiceId(e.target.value)} className={inputStyles}>
            <option value="">All services</option>
            {services?.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </div>

        {/* Metric + Condition + Threshold in a row */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className={labelStyles}>Metric</label>
            <select value={metricType} onChange={(e) => setMetricType(e.target.value)} className={inputStyles}>
              {metricTypes.map((m) => (
                <option key={m} value={m}>
                  {m.replace(/_/g, ' ')}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelStyles}>Condition</label>
            <select value={condition} onChange={(e) => setCondition(e.target.value)} className={inputStyles}>
              {conditions.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelStyles}>Threshold</label>
            <input
              type="number"
              value={threshold}
              onChange={(e) => setThreshold(parseFloat(e.target.value))}
              className={inputStyles}
              step="any"
              min="0"
            />
          </div>
        </div>

        {/* Severity + Cooldown */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className={labelStyles}>Severity</label>
            <div className="flex gap-2">
              {severities.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setSeverity(s)}
                  className={cn(
                    'flex-1 py-2 rounded-lg text-xs font-medium border transition-all capitalize',
                    severity === s
                      ? s === 'critical'
                        ? 'bg-severity-critical-bg border-severity-critical/30 text-severity-critical'
                        : s === 'warning'
                          ? 'bg-severity-warning-bg border-severity-warning/30 text-severity-warning'
                          : 'bg-severity-info-bg border-severity-info/30 text-severity-info'
                      : 'border-sentinel-border bg-sentinel-surface text-sentinel-text-muted hover:text-sentinel-text'
                  )}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className={labelStyles}>Cooldown (minutes)</label>
            <input
              type="number"
              value={cooldown}
              onChange={(e) => setCooldown(parseInt(e.target.value))}
              className={inputStyles}
              min="1"
              max="60"
            />
          </div>
        </div>

        {/* Actions */}
        <div className="flex justify-end gap-3 pt-2">
          <Button type="button" variant="ghost" onClick={onCancel}>
            Cancel
          </Button>
          <Button type="submit">Create Rule</Button>
        </div>
      </form>
    </Card>
  );
}
