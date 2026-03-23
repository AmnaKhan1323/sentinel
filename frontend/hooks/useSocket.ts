'use client';

import { useEffect, useRef, useState, useCallback } from 'react';
import { useDashboardStore } from '@/store/dashboardStore';
import type { MetricUpdate, Alert, WSMessage } from '@/types';

const WS_URL = process.env.NEXT_PUBLIC_WS_URL || 'ws://localhost:4000/ws';

export function useSocket() {
  const [isConnected, setIsConnected] = useState(false);
  const [lastMessage, setLastMessage] = useState<WSMessage | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimeoutRef = useRef<NodeJS.Timeout>();
  const reconnectAttemptsRef = useRef(0);
  const maxReconnectAttempts = 50;
  const { updateServiceMetric, addAlert, setConnected } = useDashboardStore();

  const connect = useCallback(() => {
    if (wsRef.current?.readyState === WebSocket.OPEN) return;

    try {
      const ws = new WebSocket(WS_URL);

      ws.onopen = () => {
        setIsConnected(true);
        setConnected(true);
        reconnectAttemptsRef.current = 0;

        // Subscribe to all channels
        ws.send(JSON.stringify({ type: 'subscribe', channel: 'global' }));
        ws.send(JSON.stringify({ type: 'subscribe', channel: 'metrics' }));
        ws.send(JSON.stringify({ type: 'subscribe', channel: 'alerts' }));
      };

      ws.onmessage = (event) => {
        try {
          const message: WSMessage = JSON.parse(event.data);
          setLastMessage(message);

          switch (message.type) {
            case 'metric-update': {
              const payload = message.payload as MetricUpdate;
              updateServiceMetric(payload);
              break;
            }
            case 'alert-new': {
              const alert = message.payload as Alert;
              addAlert(alert);
              break;
            }
            case 'health-check-result': {
              const hc = message.payload as { service_id: string; status: string; response_time_ms: number };
              updateServiceMetric({
                service_id: hc.service_id,
                service_name: '',
                status: hc.status as MetricUpdate['status'],
                latency: hc.response_time_ms || 0,
                cpu: 0,
                memory: 0,
                error_rate: 0,
                throughput: 0,
              });
              break;
            }
          }
        } catch {
          // ignore malformed messages
        }
      };

      ws.onclose = () => {
        setIsConnected(false);
        setConnected(false);
        wsRef.current = null;

        if (reconnectAttemptsRef.current < maxReconnectAttempts) {
          const delay = Math.min(1000 * Math.pow(1.5, reconnectAttemptsRef.current), 15000);
          reconnectAttemptsRef.current++;
          reconnectTimeoutRef.current = setTimeout(connect, delay);
        }
      };

      ws.onerror = () => {
        ws.close();
      };

      wsRef.current = ws;
    } catch {
      // connection failed, will retry
    }
  }, [updateServiceMetric, addAlert, setConnected]);

  const disconnect = useCallback(() => {
    if (reconnectTimeoutRef.current) {
      clearTimeout(reconnectTimeoutRef.current);
    }
    reconnectAttemptsRef.current = maxReconnectAttempts; // prevent reconnect
    wsRef.current?.close();
    wsRef.current = null;
    setIsConnected(false);
    setConnected(false);
  }, [setConnected]);

  useEffect(() => {
    connect();
    return () => disconnect();
  }, [connect, disconnect]);

  return { isConnected, lastMessage, connect, disconnect };
}
