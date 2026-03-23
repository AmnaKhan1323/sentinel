'use client';

import { useState } from 'react';
import { useServices } from '@/hooks/useMetrics';
import ServiceCard from '@/components/services/ServiceCard';
import { FullPageSpinner } from '@/components/ui/Spinner';
import { Search, Filter } from 'lucide-react';
import { cn, formatServiceName } from '@/lib/utils';
import type { ServiceStatus } from '@/types';

const statusFilters: { value: ServiceStatus | 'all'; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'healthy', label: 'Healthy' },
  { value: 'degraded', label: 'Degraded' },
  { value: 'down', label: 'Down' },
];

const regionFilters = ['all', 'us-east-1', 'us-west-2', 'eu-west-1', 'ap-southeast-1'];

export default function ServicesPage() {
  const { data: services, isLoading } = useServices();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<ServiceStatus | 'all'>('all');
  const [regionFilter, setRegionFilter] = useState('all');

  if (isLoading) return <FullPageSpinner />;

  const filtered = (services || []).filter((s) => {
    if (search && !s.name.toLowerCase().includes(search.toLowerCase())) return false;
    if (statusFilter !== 'all' && s.status !== statusFilter) return false;
    if (regionFilter !== 'all' && s.region !== regionFilter) return false;
    return true;
  });

  const statusCounts: Record<ServiceStatus | 'all', number> = {
    all: services?.length || 0,
    healthy: services?.filter((s) => s.status === 'healthy').length || 0,
    degraded: services?.filter((s) => s.status === 'degraded').length || 0,
    down: services?.filter((s) => s.status === 'down').length || 0,
    unknown: services?.filter((s) => s.status === 'unknown').length || 0,
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-white">Services</h1>
        <p className="text-sm text-sentinel-text-dim mt-1">
          Monitor all {services?.length || 0} microservices across your infrastructure
        </p>
      </div>

      {/* Filters */}
      <div className="flex items-center gap-4 flex-wrap">
        {/* Search */}
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-sentinel-text-dim" />
          <input
            type="text"
            placeholder="Search services..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full h-10 pl-10 pr-4 rounded-lg bg-sentinel-card border border-sentinel-border text-sm text-sentinel-text placeholder:text-sentinel-text-dim focus:outline-none focus:ring-2 focus:ring-sentinel-accent/40 transition-all"
          />
        </div>

        {/* Status filter */}
        <div className="flex items-center gap-1 bg-sentinel-card rounded-lg border border-sentinel-border p-1">
          {statusFilters.map((f) => (
            <button
              key={f.value}
              onClick={() => setStatusFilter(f.value)}
              className={cn(
                'px-3 py-1.5 rounded-md text-xs font-medium transition-all',
                statusFilter === f.value
                  ? f.value === 'healthy'
                    ? 'bg-status-healthy-bg text-status-healthy'
                    : f.value === 'degraded'
                      ? 'bg-status-degraded-bg text-status-degraded'
                      : f.value === 'down'
                        ? 'bg-status-down-bg text-status-down'
                        : 'bg-sentinel-accent/10 text-sentinel-accent'
                  : 'text-sentinel-text-muted hover:text-sentinel-text'
              )}
            >
              {f.label} ({statusCounts[f.value]})
            </button>
          ))}
        </div>

        {/* Region filter */}
        <select
          value={regionFilter}
          onChange={(e) => setRegionFilter(e.target.value)}
          className="h-10 px-3 rounded-lg bg-sentinel-card border border-sentinel-border text-sm text-sentinel-text focus:outline-none focus:ring-2 focus:ring-sentinel-accent/40"
        >
          {regionFilters.map((r) => (
            <option key={r} value={r}>
              {r === 'all' ? 'All Regions' : r}
            </option>
          ))}
        </select>
      </div>

      {/* Results count */}
      <p className="text-xs text-sentinel-text-dim">
        Showing {filtered.length} of {services?.length || 0} services
      </p>

      {/* Service cards */}
      {filtered.length > 0 ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filtered.map((service) => (
            <ServiceCard key={service.id} service={service} />
          ))}
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center py-20 text-sentinel-text-dim">
          <Filter className="h-10 w-10 mb-3 opacity-50" />
          <p className="text-sm">No services match your filters</p>
        </div>
      )}
    </div>
  );
}
