'use client';

import { cn } from '@/lib/utils';
import type { ServiceStatus } from '@/types';

interface StatusDotProps {
  status: ServiceStatus;
  size?: 'sm' | 'md' | 'lg';
  pulse?: boolean;
  className?: string;
}

const sizeMap = {
  sm: 'h-2 w-2',
  md: 'h-3 w-3',
  lg: 'h-4 w-4',
};

const colorMap: Record<ServiceStatus, string> = {
  healthy: 'bg-status-healthy',
  degraded: 'bg-status-degraded',
  down: 'bg-status-down',
  unknown: 'bg-status-unknown',
};

const glowMap: Record<ServiceStatus, string> = {
  healthy: 'shadow-[0_0_8px_rgba(34,197,94,0.6)]',
  degraded: 'shadow-[0_0_8px_rgba(234,179,8,0.6)]',
  down: 'shadow-[0_0_8px_rgba(239,68,68,0.6)]',
  unknown: 'shadow-[0_0_8px_rgba(107,114,128,0.4)]',
};

export default function StatusDot({ status, size = 'md', pulse = true, className }: StatusDotProps) {
  return (
    <span className={cn('relative inline-flex', className)}>
      {pulse && status !== 'unknown' && (
        <span
          className={cn(
            'absolute inline-flex h-full w-full rounded-full opacity-75 animate-ping',
            colorMap[status]
          )}
        />
      )}
      <span
        className={cn(
          'relative inline-flex rounded-full',
          sizeMap[size],
          colorMap[status],
          glowMap[status]
        )}
      />
    </span>
  );
}
