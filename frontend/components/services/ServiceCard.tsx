'use client';

import Link from 'next/link';
import StatusDot from '@/components/ui/StatusDot';
import { formatLatency, formatServiceName, cn } from '@/lib/utils';
import type { ServiceOverview } from '@/types';

interface ServiceCardProps {
  service: ServiceOverview;
}

export default function ServiceCard({ service }: ServiceCardProps) {
  return (
    <Link href={`/services/${service.id}`}>
      <div
        className={cn(
          'rounded-xl border p-5 transition-all duration-200 hover:scale-[1.01] cursor-pointer group',
          service.status === 'down'
            ? 'border-status-down/30 bg-status-down-bg hover:border-status-down/50'
            : service.status === 'degraded'
              ? 'border-status-degraded/30 bg-status-degraded-bg hover:border-status-degraded/50'
              : 'border-sentinel-border bg-sentinel-card/80 hover:border-sentinel-border-light hover:bg-sentinel-card'
        )}
      >
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <StatusDot status={service.status} />
            <div>
              <h3 className="text-sm font-semibold text-sentinel-text group-hover:text-white transition-colors">
                {formatServiceName(service.name)}
              </h3>
              <p className="text-xs text-sentinel-text-dim">{service.host}:{service.port}</p>
            </div>
          </div>
          <div className="text-right">
            <span className={cn(
              'text-xs font-medium px-2 py-1 rounded-full',
              service.status === 'healthy' ? 'bg-status-healthy-bg text-status-healthy' :
              service.status === 'degraded' ? 'bg-status-degraded-bg text-status-degraded' :
              service.status === 'down' ? 'bg-status-down-bg text-status-down' :
              'bg-gray-800 text-gray-400'
            )}>
              {service.status}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div>
            <p className="text-[10px] text-sentinel-text-dim uppercase tracking-wider">Latency</p>
            <p className={cn(
              'text-sm font-mono font-bold mt-0.5',
              service.avg_latency > 500 ? 'text-status-down' :
              service.avg_latency > 200 ? 'text-status-degraded' :
              'text-sentinel-text'
            )}>
              {formatLatency(service.avg_latency)}
            </p>
          </div>
          <div>
            <p className="text-[10px] text-sentinel-text-dim uppercase tracking-wider">Error Rate</p>
            <p className={cn(
              'text-sm font-mono font-bold mt-0.5',
              service.error_rate > 5 ? 'text-status-down' :
              service.error_rate > 1 ? 'text-status-degraded' :
              'text-status-healthy'
            )}>
              {service.error_rate.toFixed(2)}%
            </p>
          </div>
          <div>
            <p className="text-[10px] text-sentinel-text-dim uppercase tracking-wider">Uptime</p>
            <p className="text-sm font-mono font-bold text-sentinel-text mt-0.5">
              {service.uptime_percentage.toFixed(2)}%
            </p>
          </div>
          <div>
            <p className="text-[10px] text-sentinel-text-dim uppercase tracking-wider">Region</p>
            <p className="text-sm font-mono text-sentinel-text-muted mt-0.5">
              {service.region}
            </p>
          </div>
        </div>
      </div>
    </Link>
  );
}
