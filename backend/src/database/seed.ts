import { getPool } from './connection';
import { logger } from '../utils/logger';
import { config } from '../config';
import dotenv from 'dotenv';

dotenv.config();

export interface ServiceSeed {
  name: string;
  host: string;
  port: number;
  environment: string;
  region: string;
}

/** The 26 demo services. Shared by the DB seed, the in-process simulator
 *  (seeds them when a DB is present) and the in-memory demo store. */
export const serviceSeeds: ServiceSeed[] = [
  { name: 'api-gateway', host: '10.0.1.10', port: 8080, environment: 'production', region: 'us-east-1' },
  { name: 'auth-service', host: '10.0.1.11', port: 8081, environment: 'production', region: 'us-east-1' },
  { name: 'user-service', host: '10.0.1.12', port: 8082, environment: 'production', region: 'us-east-1' },
  { name: 'payment-service', host: '10.0.1.13', port: 8083, environment: 'production', region: 'us-east-1' },
  { name: 'order-service', host: '10.0.1.14', port: 8084, environment: 'production', region: 'us-east-1' },
  { name: 'inventory-service', host: '10.0.1.15', port: 8085, environment: 'production', region: 'us-east-1' },
  { name: 'shipping-service', host: '10.0.1.16', port: 8086, environment: 'production', region: 'us-west-2' },
  { name: 'notification-service', host: '10.0.2.10', port: 8087, environment: 'production', region: 'us-west-2' },
  { name: 'analytics-service', host: '10.0.2.11', port: 8088, environment: 'production', region: 'us-west-2' },
  { name: 'search-service', host: '10.0.2.12', port: 8089, environment: 'production', region: 'us-west-2' },
  { name: 'recommendation-service', host: '10.0.2.13', port: 8090, environment: 'production', region: 'eu-west-1' },
  { name: 'catalog-service', host: '10.0.2.14', port: 8091, environment: 'production', region: 'eu-west-1' },
  { name: 'cart-service', host: '10.0.2.15', port: 8092, environment: 'production', region: 'eu-west-1' },
  { name: 'pricing-service', host: '10.0.3.10', port: 8093, environment: 'production', region: 'eu-west-1' },
  { name: 'email-service', host: '10.0.3.11', port: 8094, environment: 'production', region: 'ap-southeast-1' },
  { name: 'sms-service', host: '10.0.3.12', port: 8095, environment: 'production', region: 'ap-southeast-1' },
  { name: 'file-storage-service', host: '10.0.3.13', port: 8096, environment: 'production', region: 'ap-southeast-1' },
  { name: 'cache-service', host: '10.0.3.14', port: 6379, environment: 'production', region: 'us-east-1' },
  { name: 'queue-service', host: '10.0.3.15', port: 5672, environment: 'production', region: 'us-east-1' },
  { name: 'logging-service', host: '10.0.4.10', port: 8097, environment: 'production', region: 'us-east-1' },
  { name: 'config-service', host: '10.0.4.11', port: 8098, environment: 'production', region: 'us-east-1' },
  { name: 'audit-service', host: '10.0.4.12', port: 8099, environment: 'production', region: 'us-east-1' },
  { name: 'rate-limiter-service', host: '10.0.4.13', port: 8100, environment: 'production', region: 'us-east-1' },
  { name: 'cdn-service', host: '10.0.4.14', port: 8101, environment: 'production', region: 'us-east-1' },
  { name: 'webhook-service', host: '10.0.4.15', port: 8102, environment: 'production', region: 'us-west-2' },
  { name: 'scheduler-service', host: '10.0.4.16', port: 8103, environment: 'production', region: 'us-west-2' },
];

async function seed(): Promise<void> {
  const pool = getPool();

  try {
    logger.info('Starting database seed...');

    // Clear existing services (cascades to metrics, health_checks, alerts)
    await pool.query('DELETE FROM incidents');
    await pool.query('DELETE FROM alert_rules');
    await pool.query('DELETE FROM alerts');
    await pool.query('DELETE FROM health_checks');
    await pool.query('DELETE FROM metrics');
    await pool.query('DELETE FROM services');

    logger.info('Cleared existing data');

    // Insert services
    for (const service of serviceSeeds) {
      await pool.query(
        `INSERT INTO services (name, host, port, status, environment, region, last_heartbeat)
         VALUES ($1, $2, $3, 'healthy', $4, $5, NOW())
         ON CONFLICT (name) DO UPDATE SET
           host = EXCLUDED.host,
           port = EXCLUDED.port,
           environment = EXCLUDED.environment,
           region = EXCLUDED.region,
           last_heartbeat = NOW()`,
        [service.name, service.host, service.port, service.environment, service.region]
      );
    }

    logger.info(`Seeded ${serviceSeeds.length} services`);

    // Create default alert rules for critical services
    const criticalServices = ['api-gateway', 'auth-service', 'payment-service', 'order-service'];

    for (const serviceName of criticalServices) {
      const result = await pool.query('SELECT id FROM services WHERE name = $1', [serviceName]);
      if (result.rows.length > 0) {
        const serviceId = result.rows[0].id;

        // High latency alert
        await pool.query(
          `INSERT INTO alert_rules (service_id, metric_type, condition, threshold, severity, cooldown_minutes)
           VALUES ($1, 'latency', '>', 500, 'warning', 5)
           ON CONFLICT DO NOTHING`,
          [serviceId]
        );

        // Critical latency alert
        await pool.query(
          `INSERT INTO alert_rules (service_id, metric_type, condition, threshold, severity, cooldown_minutes)
           VALUES ($1, 'latency', '>', 1000, 'critical', 2)
           ON CONFLICT DO NOTHING`,
          [serviceId]
        );

        // High error rate alert
        await pool.query(
          `INSERT INTO alert_rules (service_id, metric_type, condition, threshold, severity, cooldown_minutes)
           VALUES ($1, 'error_rate', '>', 5, 'critical', 3)
           ON CONFLICT DO NOTHING`,
          [serviceId]
        );
      }
    }

    logger.info('Created default alert rules for critical services');
    logger.info('Database seed complete!');
  } catch (error: any) {
    logger.error('Seed failed', { error: error.message });
    throw error;
  } finally {
    await pool.end();
  }
}

// Only run when executed directly (`npm run db:seed`), not when imported
// for `serviceSeeds` by the simulator / demo store.
if (require.main === module) {
  seed()
    .then(() => process.exit(0))
    .catch(() => process.exit(1));
}
