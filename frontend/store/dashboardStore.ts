import { create } from 'zustand';
import type { MetricUpdate, Alert, ServiceOverview, DashboardStats } from '@/types';

interface DashboardState {
  isConnected: boolean;
  services: Map<string, ServiceOverview>;
  recentMetrics: Map<string, MetricUpdate>;
  alerts: Alert[];
  stats: DashboardStats | null;
  latencyHistory: Map<string, { time: string; value: number }[]>;

  setConnected: (connected: boolean) => void;
  setStats: (stats: DashboardStats) => void;
  setServices: (services: ServiceOverview[]) => void;
  updateServiceMetric: (update: MetricUpdate) => void;
  addAlert: (alert: Alert) => void;
  removeAlert: (id: string) => void;
  clearAlerts: () => void;
}

const MAX_HISTORY_POINTS = 60;
const MAX_ALERTS = 100;

export const useDashboardStore = create<DashboardState>((set) => ({
  isConnected: false,
  services: new Map(),
  recentMetrics: new Map(),
  alerts: [],
  stats: null,
  latencyHistory: new Map(),

  setConnected: (connected) => set({ isConnected: connected }),

  setStats: (stats) => set({ stats }),

  setServices: (services) =>
    set(() => {
      const map = new Map<string, ServiceOverview>();
      services.forEach((s) => map.set(s.id, s));
      return { services: map };
    }),

  updateServiceMetric: (update) =>
    set((state) => {
      const newMetrics = new Map(state.recentMetrics);
      newMetrics.set(update.service_id, update);

      // Update service status in local state
      const newServices = new Map(state.services);
      const existing = newServices.get(update.service_id);
      if (existing) {
        newServices.set(update.service_id, {
          ...existing,
          status: update.status,
          avg_latency: update.latency,
          error_rate: update.error_rate,
        });
      }

      // Track latency history
      const newHistory = new Map(state.latencyHistory);
      const history = newHistory.get(update.service_id) || [];
      const updated = [
        ...history.slice(-(MAX_HISTORY_POINTS - 1)),
        { time: new Date().toISOString(), value: update.latency },
      ];
      newHistory.set(update.service_id, updated);

      return { recentMetrics: newMetrics, services: newServices, latencyHistory: newHistory };
    }),

  addAlert: (alert) =>
    set((state) => ({
      alerts: [alert, ...state.alerts].slice(0, MAX_ALERTS),
    })),

  removeAlert: (id) =>
    set((state) => ({
      alerts: state.alerts.filter((a) => a.id !== id),
    })),

  clearAlerts: () => set({ alerts: [] }),
}));
