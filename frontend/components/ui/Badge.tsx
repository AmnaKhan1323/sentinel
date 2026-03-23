import { cn } from '@/lib/utils';
import type { AlertSeverity, ServiceStatus } from '@/types';

interface BadgeProps {
  children: React.ReactNode;
  variant?: 'default' | 'severity' | 'status' | 'outline';
  severity?: AlertSeverity;
  status?: ServiceStatus;
  className?: string;
}

const severityStyles: Record<AlertSeverity, string> = {
  critical: 'bg-severity-critical-bg text-severity-critical border border-severity-critical/20',
  warning: 'bg-severity-warning-bg text-severity-warning border border-severity-warning/20',
  info: 'bg-severity-info-bg text-severity-info border border-severity-info/20',
};

const statusStyles: Record<ServiceStatus, string> = {
  healthy: 'bg-status-healthy-bg text-status-healthy border border-status-healthy/20',
  degraded: 'bg-status-degraded-bg text-status-degraded border border-status-degraded/20',
  down: 'bg-status-down-bg text-status-down border border-status-down/20',
  unknown: 'bg-gray-800 text-gray-400 border border-gray-700',
};

export default function Badge({ children, variant = 'default', severity, status, className }: BadgeProps) {
  const baseStyles = 'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium';

  let variantStyles = 'bg-sentinel-card text-sentinel-text border border-sentinel-border';

  if (variant === 'severity' && severity) {
    variantStyles = severityStyles[severity];
  } else if (variant === 'status' && status) {
    variantStyles = statusStyles[status];
  } else if (variant === 'outline') {
    variantStyles = 'bg-transparent text-sentinel-text-muted border border-sentinel-border-light';
  }

  return <span className={cn(baseStyles, variantStyles, className)}>{children}</span>;
}
