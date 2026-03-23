'use client';

import { useQuery } from '@tanstack/react-query';
import {
  fetchDashboardStats,
  fetchServiceOverview,
  fetchAlerts,
  fetchPercentiles,
  fetchServiceDetail,
  fetchServiceMetrics,
  fetchIncidents,
  fetchAlertRules,
  fetchServices,
} from '@/lib/api';

export function useDashboardStats() {
  return useQuery({
    queryKey: ['dashboard-stats'],
    queryFn: fetchDashboardStats,
    refetchInterval: 5000,
    staleTime: 3000,
  });
}

export function useServiceOverview() {
  return useQuery({
    queryKey: ['service-overview'],
    queryFn: fetchServiceOverview,
    refetchInterval: 5000,
    staleTime: 3000,
  });
}

export function useServices() {
  return useQuery({
    queryKey: ['services'],
    queryFn: fetchServices,
    refetchInterval: 10000,
    staleTime: 5000,
  });
}

export function useServiceDetail(id: string) {
  return useQuery({
    queryKey: ['service-detail', id],
    queryFn: () => fetchServiceDetail(id),
    refetchInterval: 5000,
    staleTime: 3000,
    enabled: !!id,
  });
}

export function useServiceMetrics(serviceId: string, type?: string, range: string = '1h') {
  return useQuery({
    queryKey: ['service-metrics', serviceId, type, range],
    queryFn: () => fetchServiceMetrics(serviceId, type, range),
    refetchInterval: 10000,
    staleTime: 5000,
    enabled: !!serviceId,
  });
}

export function usePercentiles(serviceId: string, metric: string = 'latency', range: string = '1h') {
  return useQuery({
    queryKey: ['percentiles', serviceId, metric, range],
    queryFn: () => fetchPercentiles(serviceId, metric, range),
    refetchInterval: 10000,
    staleTime: 5000,
    enabled: !!serviceId,
  });
}

export function useAlerts(params?: { severity?: string; acknowledged?: string; limit?: number }) {
  return useQuery({
    queryKey: ['alerts', params],
    queryFn: () => fetchAlerts(params),
    refetchInterval: 5000,
    staleTime: 3000,
  });
}

export function useAlertRules() {
  return useQuery({
    queryKey: ['alert-rules'],
    queryFn: fetchAlertRules,
    refetchInterval: 30000,
    staleTime: 15000,
  });
}

export function useIncidents(params?: { status?: string; severity?: string }) {
  return useQuery({
    queryKey: ['incidents', params],
    queryFn: () => fetchIncidents(params),
    refetchInterval: 10000,
    staleTime: 5000,
  });
}
