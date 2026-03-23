'use client';

import { motion } from 'framer-motion';
import { AlertTriangle, CheckCircle, Clock } from 'lucide-react';
import Badge from '@/components/ui/Badge';
import Card, { CardHeader, CardTitle } from '@/components/ui/Card';
import { timeAgo, formatServiceName, cn } from '@/lib/utils';
import type { Alert } from '@/types';

interface AlertsFeedProps {
  alerts: Alert[];
  maxItems?: number;
}

const severityIcons = {
  critical: AlertTriangle,
  warning: AlertTriangle,
  info: Clock,
};

export default function AlertsFeed({ alerts, maxItems = 8 }: AlertsFeedProps) {
  const displayAlerts = alerts.slice(0, maxItems);

  return (
    <Card className="h-full">
      <CardHeader>
        <CardTitle>Recent Alerts</CardTitle>
        {alerts.length > 0 && (
          <span className="text-xs text-sentinel-text-dim">{alerts.length} total</span>
        )}
      </CardHeader>

      {displayAlerts.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-12 text-sentinel-text-dim">
          <CheckCircle className="h-8 w-8 mb-2 text-status-healthy" />
          <p className="text-sm">All clear — no recent alerts</p>
        </div>
      ) : (
        <div className="space-y-2 max-h-[400px] overflow-y-auto pr-1 custom-scrollbar">
          {displayAlerts.map((alert, index) => {
            const Icon = severityIcons[alert.severity] || AlertTriangle;

            return (
              <motion.div
                key={alert.id}
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: index * 0.05 }}
                className={cn(
                  'flex items-start gap-3 p-3 rounded-lg border transition-all duration-200 hover:bg-sentinel-surface/50',
                  alert.severity === 'critical'
                    ? 'border-severity-critical/20 bg-severity-critical-bg'
                    : alert.severity === 'warning'
                      ? 'border-severity-warning/20 bg-severity-warning-bg'
                      : 'border-sentinel-border bg-sentinel-surface/30'
                )}
              >
                <Icon
                  className={cn(
                    'h-4 w-4 mt-0.5 flex-shrink-0',
                    alert.severity === 'critical'
                      ? 'text-severity-critical'
                      : alert.severity === 'warning'
                        ? 'text-severity-warning'
                        : 'text-severity-info'
                  )}
                />

                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <Badge variant="severity" severity={alert.severity}>
                      {alert.severity}
                    </Badge>
                    {alert.acknowledged && (
                      <span className="text-[10px] text-status-healthy">ACK</span>
                    )}
                  </div>
                  <p className="text-xs text-sentinel-text leading-relaxed line-clamp-2">
                    {alert.message}
                  </p>
                  <div className="flex items-center gap-2 mt-1.5">
                    {alert.service_name && (
                      <span className="text-[10px] font-medium text-sentinel-accent">
                        {formatServiceName(alert.service_name)}
                      </span>
                    )}
                    <span className="text-[10px] text-sentinel-text-dim">
                      {timeAgo(alert.created_at)}
                    </span>
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>
      )}
    </Card>
  );
}
