'use client';

import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useIncidents } from '@/hooks/useMetrics';
import { updateIncident, createIncident } from '@/lib/api';
import Card, { CardHeader, CardTitle } from '@/components/ui/Card';
import Badge from '@/components/ui/Badge';
import Button from '@/components/ui/Button';
import { FullPageSpinner } from '@/components/ui/Spinner';
import { timeAgo, cn, formatServiceName } from '@/lib/utils';
import { format } from 'date-fns';
import {
  ShieldAlert,
  Plus,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Eye,
  ArrowRight,
} from 'lucide-react';
import type { Incident, IncidentStatus, AlertSeverity } from '@/types';

const statusFilters: { value: IncidentStatus | 'all'; label: string; icon: typeof Clock }[] = [
  { value: 'all', label: 'All', icon: ShieldAlert },
  { value: 'investigating', label: 'Investigating', icon: AlertTriangle },
  { value: 'identified', label: 'Identified', icon: Eye },
  { value: 'monitoring', label: 'Monitoring', icon: Clock },
  { value: 'resolved', label: 'Resolved', icon: CheckCircle2 },
];

const statusColors: Record<IncidentStatus, string> = {
  investigating: 'text-severity-critical bg-severity-critical-bg border-severity-critical/20',
  identified: 'text-severity-warning bg-severity-warning-bg border-severity-warning/20',
  monitoring: 'text-severity-info bg-severity-info-bg border-severity-info/20',
  resolved: 'text-status-healthy bg-status-healthy-bg border-status-healthy/20',
};

export default function IncidentsPage() {
  const [statusFilter, setStatusFilter] = useState<IncidentStatus | 'all'>('all');
  const [showCreate, setShowCreate] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newDescription, setNewDescription] = useState('');
  const [newSeverity, setNewSeverity] = useState<AlertSeverity>('warning');

  const queryParams = {
    status: statusFilter !== 'all' ? statusFilter : undefined,
  };

  const { data, isLoading } = useIncidents(queryParams);
  const queryClient = useQueryClient();

  const updateMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) => updateIncident(id, { status }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['incidents'] }),
  });

  const createMutation = useMutation({
    mutationFn: createIncident,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['incidents'] });
      setShowCreate(false);
      setNewTitle('');
      setNewDescription('');
    },
  });

  if (isLoading) return <FullPageSpinner />;

  const incidents = data?.data || [];

  const statusProgression: Record<string, string> = {
    investigating: 'identified',
    identified: 'monitoring',
    monitoring: 'resolved',
  };

  const inputStyles =
    'w-full h-10 px-3 rounded-lg bg-sentinel-surface border border-sentinel-border text-sm text-sentinel-text focus:outline-none focus:ring-2 focus:ring-sentinel-accent/40 transition-all';

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Incidents</h1>
          <p className="text-sm text-sentinel-text-dim mt-1">
            Track and manage infrastructure incidents
          </p>
        </div>
        <Button onClick={() => setShowCreate(!showCreate)}>
          <Plus className="h-4 w-4" />
          Declare Incident
        </Button>
      </div>

      {/* Create form */}
      {showCreate && (
        <Card className="animate-slide-up">
          <CardHeader>
            <CardTitle>Declare New Incident</CardTitle>
          </CardHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              createMutation.mutate({
                title: newTitle,
                description: newDescription || undefined,
                severity: newSeverity,
              });
            }}
            className="space-y-4"
          >
            <div>
              <label className="block text-xs font-medium text-sentinel-text-muted uppercase mb-1.5">
                Title
              </label>
              <input
                type="text"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                className={inputStyles}
                placeholder="Brief incident title"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-sentinel-text-muted uppercase mb-1.5">
                Description
              </label>
              <textarea
                value={newDescription}
                onChange={(e) => setNewDescription(e.target.value)}
                className={cn(inputStyles, 'h-20 py-2 resize-none')}
                placeholder="Describe the incident..."
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-sentinel-text-muted uppercase mb-1.5">
                Severity
              </label>
              <div className="flex gap-2">
                {(['critical', 'warning', 'info'] as AlertSeverity[]).map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setNewSeverity(s)}
                    className={cn(
                      'flex-1 py-2 rounded-lg text-xs font-medium border transition-all capitalize',
                      newSeverity === s
                        ? s === 'critical'
                          ? 'bg-severity-critical-bg border-severity-critical/30 text-severity-critical'
                          : s === 'warning'
                            ? 'bg-severity-warning-bg border-severity-warning/30 text-severity-warning'
                            : 'bg-severity-info-bg border-severity-info/30 text-severity-info'
                        : 'border-sentinel-border bg-sentinel-surface text-sentinel-text-muted'
                    )}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex justify-end gap-3">
              <Button type="button" variant="ghost" onClick={() => setShowCreate(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={!newTitle || createMutation.isPending}>
                {createMutation.isPending ? 'Creating...' : 'Declare Incident'}
              </Button>
            </div>
          </form>
        </Card>
      )}

      {/* Status filters */}
      <div className="flex items-center gap-1 bg-sentinel-card rounded-lg border border-sentinel-border p-1 w-fit">
        {statusFilters.map((f) => {
          const Icon = f.icon;
          return (
            <button
              key={f.value}
              onClick={() => setStatusFilter(f.value)}
              className={cn(
                'flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-all',
                statusFilter === f.value
                  ? 'bg-sentinel-accent/10 text-sentinel-accent'
                  : 'text-sentinel-text-muted hover:text-sentinel-text'
              )}
            >
              <Icon className="h-3.5 w-3.5" />
              {f.label}
            </button>
          );
        })}
      </div>

      {/* Incident list */}
      {incidents.length > 0 ? (
        <div className="space-y-4">
          {incidents.map((incident) => (
            <Card key={incident.id} className="animate-slide-up">
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <div className="flex items-center gap-3 mb-2">
                    <Badge variant="severity" severity={incident.severity}>
                      {incident.severity.toUpperCase()}
                    </Badge>
                    <span
                      className={cn(
                        'text-xs font-medium px-2 py-0.5 rounded-full border capitalize',
                        statusColors[incident.status]
                      )}
                    >
                      {incident.status}
                    </span>
                  </div>

                  <h3 className="text-base font-semibold text-white mb-1">{incident.title}</h3>
                  {incident.description && (
                    <p className="text-sm text-sentinel-text-muted mb-3">{incident.description}</p>
                  )}

                  {/* Timeline */}
                  <div className="flex items-center gap-4 text-xs text-sentinel-text-dim">
                    <span>Started: {format(new Date(incident.started_at), 'MMM d, HH:mm')}</span>
                    {incident.resolved_at && (
                      <span>
                        Resolved: {format(new Date(incident.resolved_at), 'MMM d, HH:mm')}
                      </span>
                    )}
                    <span>{timeAgo(incident.started_at)}</span>
                  </div>

                  {/* Affected services */}
                  {incident.services && incident.services.length > 0 && (
                    <div className="flex items-center gap-2 mt-2 flex-wrap">
                      <span className="text-[10px] text-sentinel-text-dim uppercase">Affected:</span>
                      {incident.services.map((svc, i) => (
                        <span
                          key={i}
                          className="text-[10px] px-2 py-0.5 rounded bg-sentinel-surface border border-sentinel-border text-sentinel-text-muted"
                        >
                          {svc}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                {/* Actions */}
                {incident.status !== 'resolved' && (
                  <div className="ml-4">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        updateMutation.mutate({
                          id: incident.id,
                          status: statusProgression[incident.status] || 'resolved',
                        })
                      }
                      disabled={updateMutation.isPending}
                    >
                      <ArrowRight className="h-3.5 w-3.5" />
                      {statusProgression[incident.status]
                        ? `Move to ${statusProgression[incident.status]}`
                        : 'Resolve'}
                    </Button>
                  </div>
                )}
              </div>
            </Card>
          ))}
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center py-20 text-sentinel-text-dim">
          <CheckCircle2 className="h-12 w-12 mb-3 text-status-healthy opacity-50" />
          <p className="text-sm font-medium">No incidents match your filters</p>
        </div>
      )}
    </div>
  );
}
