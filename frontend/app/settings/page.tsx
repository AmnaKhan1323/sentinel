'use client';

import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useAlertRules, useServices } from '@/hooks/useMetrics';
import { createAlertRule, deleteAlertRule } from '@/lib/api';
import AlertRuleForm from '@/components/alerts/AlertRuleForm';
import Card, { CardHeader, CardTitle } from '@/components/ui/Card';
import Badge from '@/components/ui/Badge';
import Button from '@/components/ui/Button';
import { FullPageSpinner } from '@/components/ui/Spinner';
import { formatServiceName, cn } from '@/lib/utils';
import { Plus, Trash2, Settings as SettingsIcon, Shield } from 'lucide-react';

export default function SettingsPage() {
  const [showRuleForm, setShowRuleForm] = useState(false);
  const { data: rules, isLoading: rulesLoading } = useAlertRules();
  const { data: services } = useServices();
  const queryClient = useQueryClient();

  const createMutation = useMutation({
    mutationFn: createAlertRule,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['alert-rules'] });
      setShowRuleForm(false);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: deleteAlertRule,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['alert-rules'] }),
  });

  if (rulesLoading) return <FullPageSpinner />;

  return (
    <div className="space-y-6 animate-fade-in max-w-4xl">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Settings</h1>
          <p className="text-sm text-sentinel-text-dim mt-1">
            Configure alert rules and monitoring thresholds
          </p>
        </div>
      </div>

      {/* Alert Rules section */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Shield className="h-5 w-5 text-sentinel-accent" />
            <h2 className="text-lg font-semibold text-white">Alert Rules</h2>
            <span className="text-xs text-sentinel-text-dim">({rules?.length || 0} rules)</span>
          </div>
          <Button size="sm" onClick={() => setShowRuleForm(!showRuleForm)}>
            <Plus className="h-4 w-4" />
            New Rule
          </Button>
        </div>

        {showRuleForm && (
          <div className="mb-6">
            <AlertRuleForm
              services={services}
              onSubmit={(rule) => createMutation.mutate(rule)}
              onCancel={() => setShowRuleForm(false)}
            />
          </div>
        )}

        {/* Rules list */}
        {rules && rules.length > 0 ? (
          <div className="space-y-3">
            {rules.map((rule) => (
              <Card key={rule.id} className="flex items-center justify-between">
                <div className="flex items-center gap-4 flex-1">
                  <div
                    className={cn(
                      'h-10 w-10 rounded-lg flex items-center justify-center',
                      rule.severity === 'critical'
                        ? 'bg-severity-critical-bg'
                        : rule.severity === 'warning'
                          ? 'bg-severity-warning-bg'
                          : 'bg-severity-info-bg'
                    )}
                  >
                    <SettingsIcon
                      className={cn(
                        'h-5 w-5',
                        rule.severity === 'critical'
                          ? 'text-severity-critical'
                          : rule.severity === 'warning'
                            ? 'text-severity-warning'
                            : 'text-severity-info'
                      )}
                    />
                  </div>

                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-sm font-semibold text-sentinel-text capitalize">
                        {rule.metric_type.replace(/_/g, ' ')}
                      </span>
                      <span className="text-sm text-sentinel-text-muted font-mono">
                        {rule.condition} {rule.threshold}
                      </span>
                      <Badge variant="severity" severity={rule.severity}>
                        {rule.severity}
                      </Badge>
                      {!rule.enabled && (
                        <Badge variant="outline">Disabled</Badge>
                      )}
                    </div>
                    <div className="flex items-center gap-3 text-xs text-sentinel-text-dim">
                      <span>
                        {rule.service_name
                          ? formatServiceName(rule.service_name)
                          : 'All services'}
                      </span>
                      <span>Cooldown: {rule.cooldown_minutes}min</span>
                    </div>
                  </div>
                </div>

                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => deleteMutation.mutate(rule.id)}
                  disabled={deleteMutation.isPending}
                  className="text-status-down hover:bg-status-down-bg"
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </Card>
            ))}
          </div>
        ) : (
          <Card className="text-center py-12">
            <Shield className="h-10 w-10 text-sentinel-text-dim mx-auto mb-3 opacity-50" />
            <p className="text-sm text-sentinel-text-muted">No alert rules configured</p>
            <p className="text-xs text-sentinel-text-dim mt-1">
              Create rules to get notified when metrics exceed thresholds
            </p>
          </Card>
        )}
      </div>

      {/* Monitoring Configuration */}
      <Card>
        <CardHeader>
          <CardTitle>Monitoring Configuration</CardTitle>
        </CardHeader>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="rounded-lg bg-sentinel-surface p-4 border border-sentinel-border">
            <p className="text-xs text-sentinel-text-dim uppercase tracking-wider mb-1">
              Health Check Interval
            </p>
            <p className="text-lg font-mono font-bold text-sentinel-text">30s</p>
          </div>
          <div className="rounded-lg bg-sentinel-surface p-4 border border-sentinel-border">
            <p className="text-xs text-sentinel-text-dim uppercase tracking-wider mb-1">
              Metric Flush Interval
            </p>
            <p className="text-lg font-mono font-bold text-sentinel-text">5s</p>
          </div>
          <div className="rounded-lg bg-sentinel-surface p-4 border border-sentinel-border">
            <p className="text-xs text-sentinel-text-dim uppercase tracking-wider mb-1">
              Anomaly Z-Score Threshold
            </p>
            <p className="text-lg font-mono font-bold text-sentinel-text">3.0σ</p>
          </div>
          <div className="rounded-lg bg-sentinel-surface p-4 border border-sentinel-border">
            <p className="text-xs text-sentinel-text-dim uppercase tracking-wider mb-1">
              Data Retention
            </p>
            <p className="text-lg font-mono font-bold text-sentinel-text">30 days</p>
          </div>
        </div>
      </Card>
    </div>
  );
}
