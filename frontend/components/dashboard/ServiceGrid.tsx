'use client';

import { motion } from 'framer-motion';
import Link from 'next/link';
import StatusDot from '@/components/ui/StatusDot';
import { formatLatency, formatServiceName, cn } from '@/lib/utils';
import type { ServiceOverview } from '@/types';

interface ServiceGridProps {
  services: ServiceOverview[];
}

export default function ServiceGrid({ services }: ServiceGridProps) {
  const sortedServices = [...services].sort((a, b) => {
    const statusOrder = { down: 0, degraded: 1, unknown: 2, healthy: 3 };
    const aOrder = statusOrder[a.status] ?? 4;
    const bOrder = statusOrder[b.status] ?? 4;
    if (aOrder !== bOrder) return aOrder - bOrder;
    return a.name.localeCompare(b.name);
  });

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
      {sortedServices.map((service, index) => (
        <motion.div
          key={service.id}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: index * 0.02, duration: 0.25 }}
        >
          <Link href={`/services/${service.id}`}>
            <div
              className={cn(
                'rounded-xl border p-4 transition-all duration-200 hover:scale-[1.02] cursor-pointer group',
                service.status === 'down'
                  ? 'border-status-down/30 bg-status-down-bg hover:border-status-down/50'
                  : service.status === 'degraded'
                    ? 'border-status-degraded/30 bg-status-degraded-bg hover:border-status-degraded/50'
                    : 'border-sentinel-border bg-sentinel-card/80 hover:border-sentinel-border-light'
              )}
            >
              <div className="flex items-start justify-between mb-3">
                <div className="flex items-center gap-2.5">
                  <StatusDot status={service.status} size="sm" />
                  <span className="text-sm font-semibold text-sentinel-text group-hover:text-white transition-colors truncate max-w-[140px]">
                    {formatServiceName(service.name)}
                  </span>
                </div>
                <span className="text-[10px] text-sentinel-text-dim uppercase px-1.5 py-0.5 rounded bg-sentinel-surface">
                  {service.region}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <p className="text-[10px] text-sentinel-text-dim uppercase">Latency</p>
                  <p className={cn(
                    'text-sm font-mono font-semibold',
                    service.avg_latency > 500 ? 'text-status-down' :
                    service.avg_latency > 200 ? 'text-status-degraded' :
                    'text-sentinel-text'
                  )}>
                    {formatLatency(service.avg_latency)}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] text-sentinel-text-dim uppercase">Error Rate</p>
                  <p className={cn(
                    'text-sm font-mono font-semibold',
                    service.error_rate > 5 ? 'text-status-down' :
                    service.error_rate > 1 ? 'text-status-degraded' :
                    'text-sentinel-text'
                  )}>
                    {service.error_rate.toFixed(1)}%
                  </p>
                </div>
                <div>
                  <p className="text-[10px] text-sentinel-text-dim uppercase">Uptime</p>
                  <p className="text-sm font-mono font-semibold text-sentinel-text">
                    {service.uptime_percentage.toFixed(1)}%
                  </p>
                </div>
                <div>
                  <p className="text-[10px] text-sentinel-text-dim uppercase">Requests</p>
                  <p className="text-sm font-mono font-semibold text-sentinel-text">
                    {service.request_count.toLocaleString()}
                  </p>
                </div>
              </div>
            </div>
          </Link>
        </motion.div>
      ))}
    </div>
  );
}
