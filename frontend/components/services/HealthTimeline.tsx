'use client';

import { format } from 'date-fns';
import Card, { CardHeader, CardTitle } from '@/components/ui/Card';
import StatusDot from '@/components/ui/StatusDot';
import { formatLatency, cn } from '@/lib/utils';
import type { HealthCheck } from '@/types';

interface HealthTimelineProps {
  checks: HealthCheck[];
}

export default function HealthTimeline({ checks }: HealthTimelineProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Health Check Timeline</CardTitle>
        <span className="text-xs text-sentinel-text-dim">Last {checks.length} checks</span>
      </CardHeader>

      <div className="relative">
        {/* Timeline line */}
        <div className="absolute left-[18px] top-0 bottom-0 w-px bg-sentinel-border" />

        <div className="space-y-3">
          {checks.map((check, index) => (
            <div key={check.id} className="relative flex items-start gap-4 pl-1">
              {/* Dot on timeline */}
              <div className="relative z-10 mt-1">
                <StatusDot status={check.status} size="sm" pulse={index === 0} />
              </div>

              {/* Content */}
              <div
                className={cn(
                  'flex-1 rounded-lg border p-3',
                  index === 0 ? 'border-sentinel-border-light bg-sentinel-surface/50' : 'border-sentinel-border bg-transparent'
                )}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span
                      className={cn(
                        'text-xs font-medium capitalize',
                        check.status === 'healthy'
                          ? 'text-status-healthy'
                          : check.status === 'degraded'
                            ? 'text-status-degraded'
                            : 'text-status-down'
                      )}
                    >
                      {check.status}
                    </span>
                    {check.response_time_ms !== null && (
                      <span className="text-xs font-mono text-sentinel-text-muted">
                        {formatLatency(check.response_time_ms)}
                      </span>
                    )}
                  </div>
                  <span className="text-[10px] text-sentinel-text-dim font-mono">
                    {format(new Date(check.checked_at), 'HH:mm:ss')}
                  </span>
                </div>

                {check.error_message && (
                  <p className="text-xs text-status-down mt-1.5 font-mono bg-status-down-bg rounded px-2 py-1">
                    {check.error_message}
                  </p>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </Card>
  );
}
