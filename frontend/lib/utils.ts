import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { ServiceStatus, AlertSeverity } from '@/types';

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

export function formatLatency(ms: number): string {
  if (ms < 1) return '<1ms';
  if (ms < 1000) return `${Math.round(ms)}ms`;
  return `${(ms / 1000).toFixed(2)}s`;
}

export function formatUptime(percentage: number): string {
  return `${percentage.toFixed(2)}%`;
}

export function formatNumber(num: number): string {
  if (num >= 1_000_000) return `${(num / 1_000_000).toFixed(1)}M`;
  if (num >= 1_000) return `${(num / 1_000).toFixed(1)}K`;
  return num.toFixed(0);
}

export function formatThroughput(rps: number): string {
  if (rps >= 1_000) return `${(rps / 1_000).toFixed(1)}K req/s`;
  return `${Math.round(rps)} req/s`;
}

export function getStatusColor(status: ServiceStatus): string {
  switch (status) {
    case 'healthy': return 'text-status-healthy';
    case 'degraded': return 'text-status-degraded';
    case 'down': return 'text-status-down';
    default: return 'text-status-unknown';
  }
}

export function getStatusBg(status: ServiceStatus): string {
  switch (status) {
    case 'healthy': return 'bg-status-healthy-bg border-status-healthy/20';
    case 'degraded': return 'bg-status-degraded-bg border-status-degraded/20';
    case 'down': return 'bg-status-down-bg border-status-down/20';
    default: return 'bg-gray-800 border-gray-700';
  }
}

export function getSeverityColor(severity: AlertSeverity): string {
  switch (severity) {
    case 'critical': return 'text-severity-critical';
    case 'warning': return 'text-severity-warning';
    case 'info': return 'text-severity-info';
  }
}

export function getSeverityBg(severity: AlertSeverity): string {
  switch (severity) {
    case 'critical': return 'bg-severity-critical-bg border-severity-critical/20';
    case 'warning': return 'bg-severity-warning-bg border-severity-warning/20';
    case 'info': return 'bg-severity-info-bg border-severity-info/20';
  }
}

export function timeAgo(dateString: string): string {
  const now = new Date();
  const date = new Date(dateString);
  const seconds = Math.floor((now.getTime() - date.getTime()) / 1000);

  if (seconds < 60) return `${seconds}s ago`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

export function formatServiceName(name: string): string {
  return name
    .split('-')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}
