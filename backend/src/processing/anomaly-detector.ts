import { config } from '../config';
import { logger } from '../utils/logger';
import { query } from '../database/connection';
import { MetricInput, RollingStats, AlertSeverity } from '../models/types';
import { generateId, roundTo } from '../utils/helpers';
import { broadcastMessage } from '../api/websocket';

interface ServiceMetricKey {
  service_id: string;
  metric_type: string;
}

export class AnomalyDetector {
  private rollingStats: Map<string, RollingStats> = new Map();
  private readonly windowSize: number;
  private readonly zScoreThreshold: number;
  private lastAlertTime: Map<string, number> = new Map();
  private readonly alertCooldownMs: number = 60000; // 1 minute cooldown between alerts

  constructor() {
    this.windowSize = config.anomaly.windowSize;
    this.zScoreThreshold = config.anomaly.zScoreThreshold;
  }

  private getKey(serviceId: string, metricType: string): string {
    return `${serviceId}:${metricType}`;
  }

  async analyze(metric: MetricInput): Promise<void> {
    const key = this.getKey(metric.service_id, metric.metric_type);
    let stats = this.rollingStats.get(key);

    if (!stats) {
      stats = { count: 0, mean: 0, m2: 0, min: Infinity, max: -Infinity };
      this.rollingStats.set(key, stats);
    }

    // Update rolling statistics using Welford's online algorithm
    stats.count++;
    const delta = metric.value - stats.mean;
    stats.mean += delta / stats.count;
    const delta2 = metric.value - stats.mean;
    stats.m2 += delta * delta2;
    stats.min = Math.min(stats.min, metric.value);
    stats.max = Math.max(stats.max, metric.value);

    // Need at least windowSize samples before detecting anomalies
    if (stats.count < this.windowSize) return;

    const variance = stats.m2 / (stats.count - 1);
    const stdDev = Math.sqrt(variance);

    if (stdDev === 0) return; // All values the same

    const zScore = Math.abs((metric.value - stats.mean) / stdDev);

    // Check for spike anomaly
    if (zScore > this.zScoreThreshold) {
      const now = Date.now();
      const lastAlert = this.lastAlertTime.get(key) || 0;

      if (now - lastAlert > this.alertCooldownMs) {
        this.lastAlertTime.set(key, now);
        await this.createAnomaly(metric, zScore, stats, 'spike');
      }
    }

    // Check for gradual degradation (sustained high values)
    if (metric.metric_type === 'latency' && metric.value > stats.mean * 1.5 && stats.count > this.windowSize * 2) {
      const degradationKey = `degradation:${key}`;
      const lastDegAlert = this.lastAlertTime.get(degradationKey) || 0;
      const now = Date.now();

      if (now - lastDegAlert > this.alertCooldownMs * 5) {
        this.lastAlertTime.set(degradationKey, now);
        await this.createAnomaly(metric, zScore, stats, 'degradation');
      }
    }

    // Check for flatline (no variation over time)
    if (stats.count > this.windowSize && stdDev < 0.001 && metric.metric_type === 'throughput') {
      const flatlineKey = `flatline:${key}`;
      const lastFlatAlert = this.lastAlertTime.get(flatlineKey) || 0;
      const now = Date.now();

      if (now - lastFlatAlert > this.alertCooldownMs * 10) {
        this.lastAlertTime.set(flatlineKey, now);
        await this.createAnomaly(metric, 0, stats, 'flatline');
      }
    }

    // Decay old data to keep rolling window bounded
    if (stats.count > this.windowSize * 3) {
      stats.count = this.windowSize;
      stats.m2 = variance * (this.windowSize - 1);
    }
  }

  private async createAnomaly(
    metric: MetricInput,
    zScore: number,
    stats: RollingStats,
    anomalyType: 'spike' | 'degradation' | 'flatline'
  ): Promise<void> {
    const severity = this.determineSeverity(zScore, anomalyType);
    const message = this.buildMessage(metric, zScore, stats, anomalyType);

    logger.warn('Anomaly detected', {
      service_id: metric.service_id,
      metric_type: metric.metric_type,
      value: metric.value,
      mean: roundTo(stats.mean, 2),
      zScore: roundTo(zScore, 2),
      anomalyType,
      severity,
    });

    try {
      const result = await query(
        `INSERT INTO alerts (service_id, alert_type, severity, message, metric_value, threshold)
         VALUES ($1, $2, $3, $4, $5, $6)
         RETURNING *`,
        [metric.service_id, `anomaly_${anomalyType}`, severity, message, metric.value, stats.mean]
      );

      const alert = result.rows[0];

      // Broadcast alert via WebSocket
      broadcastMessage({
        type: 'alert-new',
        payload: alert,
        timestamp: new Date().toISOString(),
      });
    } catch (error: any) {
      logger.error('Failed to create anomaly alert', { error: error.message });
    }
  }

  private determineSeverity(zScore: number, anomalyType: string): AlertSeverity {
    if (anomalyType === 'flatline') return AlertSeverity.Warning;
    if (zScore > this.zScoreThreshold * 2) return AlertSeverity.Critical;
    if (zScore > this.zScoreThreshold * 1.5) return AlertSeverity.Warning;
    return AlertSeverity.Info;
  }

  private buildMessage(
    metric: MetricInput,
    zScore: number,
    stats: RollingStats,
    anomalyType: string
  ): string {
    switch (anomalyType) {
      case 'spike':
        return `${metric.metric_type} spike detected: value ${roundTo(metric.value, 2)} is ${roundTo(zScore, 1)} standard deviations from mean ${roundTo(stats.mean, 2)}`;
      case 'degradation':
        return `Gradual ${metric.metric_type} degradation: current value ${roundTo(metric.value, 2)} is 50%+ above rolling mean ${roundTo(stats.mean, 2)}`;
      case 'flatline':
        return `${metric.metric_type} flatline detected: no variation in recent ${config.anomaly.windowSize} samples (value: ${roundTo(metric.value, 2)})`;
      default:
        return `Anomaly detected in ${metric.metric_type}: value ${roundTo(metric.value, 2)}, z-score ${roundTo(zScore, 2)}`;
    }
  }

  getStats(serviceId: string, metricType: string): RollingStats | undefined {
    return this.rollingStats.get(this.getKey(serviceId, metricType));
  }

  reset(): void {
    this.rollingStats.clear();
    this.lastAlertTime.clear();
  }
}

export const anomalyDetector = new AnomalyDetector();
