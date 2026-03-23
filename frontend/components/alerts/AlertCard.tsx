'use client';

import { motion } from 'framer-motion';
import { AlertTriangle, Clock, CheckCircle2, MoreVertical } from 'lucide-react';
import Badge from '@/components/ui/Badge';
import Button from '@/components/ui/Button';
import { formatServiceName, timeAgo, cn } from '@/lib/utils';
import type { Alert } from '@/types';

interface AlertCardProps {
  alert: Alert;
  onAcknowledge?: (id: string) => void;
  onResolve?: (id: string) => void;
}

export default function AlertCard({ alert, onAcknowledge, onResolve }: AlertCardProps) {
  const isResolved = !!alert.resolved_at;

  return (
    <motion.div
      initial={{ opacity: 0, y: 5 }}
      animate={{ opacity: 1, y: 0 }}
      className={cn(
        'rounded-xl border p-4 transition-all duration-200',
        isResolved
          ? 'border-sentinel-border bg-sentinel-surface/30 opacity-70'
          : alert.severity === 'critical'
            ? 'border-severity-critical/30 bg-severity-critical-bg'
            : alert.severity === 'warning'
              ? 'border-severity-warning/30 bg-severity-warning-bg'
              : 'border-sentinel-border bg-sentinel-card/80'
      )}
    >
      <div className="flex items-start justify-between">
        <div className="flex items-start gap-3 flex-1">
          <div className="mt-0.5">
            {alert.severity === 'critical' ? (
              <AlertTriangle className="h-5 w-5 text-severity-critical" />
            ) : alert.severity === 'warning' ? (
              <AlertTriangle className="h-5 w-5 text-severity-warning" />
            ) : (
              <Clock className="h-5 w-5 text-severity-info" />
            )}
          </div>

          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap mb-1">
              <Badge variant="severity" severity={alert.severity}>
                {alert.severity.toUpperCase()}
              </Badge>
              <Badge variant="outline">{alert.alert_type.replace(/_/g, ' ')}</Badge>
              {alert.acknowledged && (
                <span className="flex items-center gap-1 text-[10px] text-status-healthy">
                  <CheckCircle2 className="h-3 w-3" />
                  ACK
                </span>
              )}
              {isResolved && (
                <span className="flex items-center gap-1 text-[10px] text-sentinel-accent">
                  <CheckCircle2 className="h-3 w-3" />
                  RESOLVED
                </span>
              )}
            </div>

            <p className="text-sm text-sentinel-text leading-relaxed">{alert.message}</p>

            <div className="flex items-center gap-4 mt-2 text-xs text-sentinel-text-dim">
              {alert.service_name && (
                <span className="text-sentinel-accent font-medium">
                  {formatServiceName(alert.service_name)}
                </span>
              )}
              <span>{timeAgo(alert.created_at)}</span>
              {alert.metric_value !== null && (
                <span className="font-mono">
                  Value: {alert.metric_value.toFixed(2)}
                  {alert.threshold !== null && ` / Threshold: ${alert.threshold.toFixed(2)}`}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Actions */}
        {!isResolved && (
          <div className="flex items-center gap-2 ml-4">
            {!alert.acknowledged && onAcknowledge && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => onAcknowledge(alert.id)}
              >
                Acknowledge
              </Button>
            )}
            {onResolve && (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => onResolve(alert.id)}
              >
                Resolve
              </Button>
            )}
          </div>
        )}
      </div>
    </motion.div>
  );
}
