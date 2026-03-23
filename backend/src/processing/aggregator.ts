import { query } from '../database/connection';
import { logger } from '../utils/logger';
import { PercentileData, DashboardStats, ServiceOverview } from '../models/types';

export class MetricAggregator {
  async getPercentiles(
    serviceId: string,
    metricType: string = 'latency',
    timeRange: string = '1h'
  ): Promise<PercentileData[]> {
    const intervalMap: Record<string, string> = {
      '1h': '1 hour',
      '6h': '6 hours',
      '12h': '12 hours',
      '24h': '24 hours',
      '7d': '7 days',
      '30d': '30 days',
    };

    const interval = intervalMap[timeRange] || '1 hour';
    const bucketSize = this.getBucketSize(timeRange);

    try {
      const result = await query(
        `SELECT
           time_bucket($1::interval, time) AS time,
           percentile_cont(0.50) WITHIN GROUP (ORDER BY value) AS p50,
           percentile_cont(0.95) WITHIN GROUP (ORDER BY value) AS p95,
           percentile_cont(0.99) WITHIN GROUP (ORDER BY value) AS p99
         FROM metrics
         WHERE service_id = $2
           AND metric_type = $3
           AND time > NOW() - $4::interval
         GROUP BY time_bucket($1::interval, time)
         ORDER BY time ASC`,
        [bucketSize, serviceId, metricType, interval]
      );

      return result.rows.map((row: any) => ({
        time: row.time,
        p50: parseFloat(row.p50) || 0,
        p95: parseFloat(row.p95) || 0,
        p99: parseFloat(row.p99) || 0,
      }));
    } catch (error: any) {
      logger.error('Failed to get percentiles', { error: error.message, serviceId });
      return [];
    }
  }

  async getDashboardStats(): Promise<DashboardStats> {
    try {
      const serviceStats = await query(`
        SELECT
          COUNT(*) AS total_services,
          COUNT(*) FILTER (WHERE status = 'healthy') AS healthy_count,
          COUNT(*) FILTER (WHERE status = 'degraded') AS degraded_count,
          COUNT(*) FILTER (WHERE status = 'down') AS down_count
        FROM services
      `);

      const latencyStats = await query(`
        SELECT
          AVG(value) AS avg_latency,
          COUNT(*) AS total_requests
        FROM metrics
        WHERE metric_type = 'latency'
          AND time > NOW() - INTERVAL '5 minutes'
      `);

      const throughputStats = await query(`
        SELECT COALESCE(AVG(value), 0) AS throughput
        FROM metrics
        WHERE metric_type = 'throughput'
          AND time > NOW() - INTERVAL '1 minute'
      `);

      const alertCount = await query(`
        SELECT COUNT(*) AS active_alerts
        FROM alerts
        WHERE acknowledged = FALSE AND resolved_at IS NULL
      `);

      const incidentCount = await query(`
        SELECT COUNT(*) AS active_incidents
        FROM incidents
        WHERE status != 'resolved'
      `);

      const stats = serviceStats.rows[0];
      const latency = latencyStats.rows[0];
      const throughput = throughputStats.rows[0];
      const alerts = alertCount.rows[0];
      const incidents = incidentCount.rows[0];

      return {
        total_services: parseInt(stats.total_services) || 0,
        healthy_count: parseInt(stats.healthy_count) || 0,
        degraded_count: parseInt(stats.degraded_count) || 0,
        down_count: parseInt(stats.down_count) || 0,
        avg_latency: parseFloat(latency.avg_latency) || 0,
        total_requests: parseInt(latency.total_requests) || 0,
        throughput: parseFloat(throughput.throughput) || 0,
        active_alerts: parseInt(alerts.active_alerts) || 0,
        active_incidents: parseInt(incidents.active_incidents) || 0,
      };
    } catch (error: any) {
      logger.error('Failed to get dashboard stats', { error: error.message });
      return {
        total_services: 0,
        healthy_count: 0,
        degraded_count: 0,
        down_count: 0,
        avg_latency: 0,
        total_requests: 0,
        throughput: 0,
        active_alerts: 0,
        active_incidents: 0,
      };
    }
  }

  async getServiceOverview(): Promise<ServiceOverview[]> {
    try {
      const result = await query(`
        SELECT
          s.*,
          COALESCE(m_lat.avg_val, 0) AS avg_latency,
          COALESCE(m_err.avg_val, 0) AS error_rate,
          COALESCE(m_req.total_val, 0) AS request_count,
          COALESCE(h.uptime_pct, 100) AS uptime_percentage
        FROM services s
        LEFT JOIN LATERAL (
          SELECT AVG(value) AS avg_val
          FROM metrics
          WHERE service_id = s.id AND metric_type = 'latency' AND time > NOW() - INTERVAL '5 minutes'
        ) m_lat ON TRUE
        LEFT JOIN LATERAL (
          SELECT AVG(value) AS avg_val
          FROM metrics
          WHERE service_id = s.id AND metric_type = 'error_rate' AND time > NOW() - INTERVAL '5 minutes'
        ) m_err ON TRUE
        LEFT JOIN LATERAL (
          SELECT SUM(value) AS total_val
          FROM metrics
          WHERE service_id = s.id AND metric_type = 'request_count' AND time > NOW() - INTERVAL '5 minutes'
        ) m_req ON TRUE
        LEFT JOIN LATERAL (
          SELECT
            (COUNT(*) FILTER (WHERE status = 'healthy')::FLOAT / NULLIF(COUNT(*), 0) * 100) AS uptime_pct
          FROM health_checks
          WHERE service_id = s.id AND checked_at > NOW() - INTERVAL '24 hours'
        ) h ON TRUE
        ORDER BY s.name ASC
      `);

      return result.rows.map((row: any) => ({
        ...row,
        avg_latency: parseFloat(row.avg_latency) || 0,
        error_rate: parseFloat(row.error_rate) || 0,
        request_count: parseInt(row.request_count) || 0,
        uptime_percentage: parseFloat(row.uptime_percentage) || 100,
      }));
    } catch (error: any) {
      logger.error('Failed to get service overview', { error: error.message });
      return [];
    }
  }

  async getServiceMetrics(
    serviceId: string,
    metricType?: string,
    timeRange: string = '1h'
  ): Promise<any[]> {
    const intervalMap: Record<string, string> = {
      '1h': '1 hour',
      '6h': '6 hours',
      '24h': '24 hours',
      '7d': '7 days',
    };
    const interval = intervalMap[timeRange] || '1 hour';
    const bucketSize = this.getBucketSize(timeRange);

    let sql = `
      SELECT
        time_bucket($1::interval, time) AS time,
        metric_type,
        AVG(value) AS avg_value,
        MIN(value) AS min_value,
        MAX(value) AS max_value,
        COUNT(*) AS sample_count
      FROM metrics
      WHERE service_id = $2
        AND time > NOW() - $3::interval
    `;
    const params: any[] = [bucketSize, serviceId, interval];

    if (metricType) {
      sql += ` AND metric_type = $4`;
      params.push(metricType);
    }

    sql += ` GROUP BY time_bucket($1::interval, time), metric_type ORDER BY time ASC`;

    try {
      const result = await query(sql, params);
      return result.rows;
    } catch (error: any) {
      logger.error('Failed to get service metrics', { error: error.message });
      return [];
    }
  }

  private getBucketSize(timeRange: string): string {
    const bucketMap: Record<string, string> = {
      '1h': '1 minute',
      '6h': '5 minutes',
      '12h': '10 minutes',
      '24h': '15 minutes',
      '7d': '1 hour',
      '30d': '6 hours',
    };
    return bucketMap[timeRange] || '1 minute';
  }
}

export const metricAggregator = new MetricAggregator();
