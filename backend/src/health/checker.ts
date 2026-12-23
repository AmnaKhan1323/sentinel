import http from 'http';
import { query } from '../database/connection';
import { logger } from '../utils/logger';
import { config } from '../config';
import { ServiceStatus } from '../models/types';
import { broadcastMessage } from '../api/websocket';
import { generateId } from '../utils/helpers';

export class HealthChecker {
  private interval: NodeJS.Timeout | null = null;
  private checking: boolean = false;

  start(): void {
    this.interval = setInterval(() => {
      this.checkAll();
    }, config.healthCheck.intervalMs);

    logger.info('HealthChecker started', {
      intervalMs: config.healthCheck.intervalMs,
    });

    // Run initial check after 5 seconds
    setTimeout(() => this.checkAll(), 5000);
  }

  stop(): void {
    if (this.interval) {
      clearInterval(this.interval);
      this.interval = null;
    }
    logger.info('HealthChecker stopped');
  }

  async checkAll(): Promise<void> {
    if (this.checking) {
      logger.debug('Health check already in progress, skipping');
      return;
    }

    this.checking = true;

    try {
      const result = await query('SELECT id, name, host, port, status FROM services ORDER BY name');
      const services = result.rows;

      logger.debug(`Running health checks for ${services.length} services`);

      const checkPromises = services.map((service: any) => this.checkService(service));
      await Promise.allSettled(checkPromises);
    } catch (error: any) {
      logger.error('Health check round failed', { error: error.message });
    } finally {
      this.checking = false;
    }
  }

  private async checkService(service: any): Promise<void> {
    const startTime = Date.now();
    let status: ServiceStatus = ServiceStatus.Down;
    let responseTime: number | null = null;
    let errorMessage: string | null = null;

    try {
      const healthy = await this.httpCheck(service.host, service.port);
      responseTime = Date.now() - startTime;

      if (healthy && responseTime < 1000) {
        status = ServiceStatus.Healthy;
      } else if (healthy && responseTime < 3000) {
        status = ServiceStatus.Degraded;
      } else if (healthy) {
        status = ServiceStatus.Degraded;
      } else {
        status = ServiceStatus.Down;
        errorMessage = 'Health check endpoint returned non-200 status';
      }
    } catch (error: any) {
      responseTime = Date.now() - startTime;
      status = ServiceStatus.Down;
      errorMessage = error.message || 'Connection failed';
    }

    // Store health check result
    try {
      await query(
        `INSERT INTO health_checks (service_id, status, response_time_ms, error_message)
         VALUES ($1, $2, $3, $4)`,
        [service.id, status, responseTime, errorMessage]
      );

      // Update service status
      const previousStatus = service.status;
      await query(
        `UPDATE services SET status = $1, last_heartbeat = NOW(), updated_at = NOW() WHERE id = $2`,
        [status, service.id]
      );

      // Broadcast health check result
      broadcastMessage({
        type: 'health-check-result',
        payload: {
          service_id: service.id,
          service_name: service.name,
          status,
          response_time_ms: responseTime,
          error_message: errorMessage,
          checked_at: new Date().toISOString(),
        },
        timestamp: new Date().toISOString(),
      });

      // Create alert on status change
      if (previousStatus !== status && previousStatus !== 'unknown') {
        await this.handleStatusChange(service, previousStatus, status, responseTime);
      }
    } catch (error: any) {
      logger.error('Failed to store health check', {
        service: service.name,
        error: error.message,
      });
    }
  }

  private httpCheck(host: string, port: number): Promise<boolean> {
    return new Promise((resolve) => {
      const timeout = config.healthCheck.timeoutMs;

      // In demo/dev mode, simulate health checks since services aren't real
      // (the seeded hosts are fake 10.0.x.x addresses). In DEMO_MODE the
      // backend normally skips this checker entirely and lets the
      // simulator own service status; this keeps it safe if re-enabled.
      if (config.demoMode || config.nodeEnv === 'development' || config.nodeEnv === 'demo') {
        // Simulate mostly healthy with occasional issues
        const rand = Math.random();
        setTimeout(() => {
          resolve(rand > 0.05); // 95% healthy
        }, Math.random() * 200 + 10);
        return;
      }

      const req = http.request(
        {
          hostname: host,
          port,
          path: '/health',
          method: 'GET',
          timeout,
        },
        (res) => {
          resolve(res.statusCode === 200);
        }
      );

      req.on('error', () => resolve(false));
      req.on('timeout', () => {
        req.destroy();
        resolve(false);
      });

      req.end();
    });
  }

  private async handleStatusChange(
    service: any,
    previousStatus: string,
    newStatus: ServiceStatus,
    responseTime: number | null
  ): Promise<void> {
    const severity =
      newStatus === ServiceStatus.Down
        ? 'critical'
        : newStatus === ServiceStatus.Degraded
          ? 'warning'
          : 'info';

    const message = `Service ${service.name} status changed: ${previousStatus} → ${newStatus}`;

    try {
      const result = await query(
        `INSERT INTO alerts (service_id, alert_type, severity, message, metric_value)
         VALUES ($1, 'status_change', $2, $3, $4)
         RETURNING *`,
        [service.id, severity, message, responseTime]
      );

      const alert = result.rows[0];

      broadcastMessage({
        type: 'service-status-change',
        payload: {
          service_id: service.id,
          service_name: service.name,
          previous_status: previousStatus,
          new_status: newStatus,
          alert,
        },
        timestamp: new Date().toISOString(),
      });

      broadcastMessage({
        type: 'alert-new',
        payload: alert,
        timestamp: new Date().toISOString(),
      });

      logger.info(message, { severity });
    } catch (error: any) {
      logger.error('Failed to create status change alert', { error: error.message });
    }
  }
}

export const healthChecker = new HealthChecker();
