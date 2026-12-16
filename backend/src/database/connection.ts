import { Pool, PoolClient } from 'pg';
import { config } from '../config';
import { logger } from '../utils/logger';
import fs from 'fs';
import path from 'path';

let pool: Pool;
let databaseAvailable = false;

/** True after initializeDatabase() succeeds. In demo mode the API falls
 *  back to the in-memory store while this is false. */
export function isDatabaseAvailable(): boolean {
  return databaseAvailable;
}

export function getPool(): Pool {
  if (!pool) {
    pool = new Pool({
      connectionString: config.database.url,
      max: config.database.maxConnections,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 5000,
      // Managed Postgres (Neon etc.) requires TLS; local/Docker does not.
      ssl: /sslmode=require|neon\.tech/.test(config.database.url)
        ? { rejectUnauthorized: false }
        : undefined,
    });

    pool.on('error', (err) => {
      logger.error('Unexpected database pool error', { error: err.message });
    });

    pool.on('connect', () => {
      logger.debug('New database connection established');
    });
  }
  return pool;
}

export async function initializeDatabase(): Promise<void> {
  const client = await getPool().connect();
  try {
    logger.info('Initializing database schema...');

    const schemaPath = path.join(__dirname, 'schema.sql');
    if (fs.existsSync(schemaPath)) {
      const schema = fs.readFileSync(schemaPath, 'utf-8');
      await client.query(schema);
      logger.info('Database schema applied successfully');
    } else {
      logger.info('No schema.sql found, applying inline schema...');
      await applyInlineSchema(client);
    }

    databaseAvailable = true;
    logger.info('Database initialization complete');
  } catch (error: any) {
    databaseAvailable = false;
    logger.error('Database initialization failed', { error: error.message });
    throw error;
  } finally {
    client.release();
  }
}

async function applyInlineSchema(client: PoolClient): Promise<void> {
  // TimescaleDB is optional: plain Postgres (e.g. Neon free tier) has no
  // timescaledb extension, and the schema/queries below work without it.
  try {
    await client.query('CREATE EXTENSION IF NOT EXISTS timescaledb CASCADE');
  } catch (err: any) {
    logger.warn('TimescaleDB extension unavailable — using plain Postgres tables', {
      error: err.message,
    });
  }
  try {
    await client.query('CREATE EXTENSION IF NOT EXISTS "pgcrypto"');
  } catch {
    // gen_random_uuid() is built into Postgres 13+, pgcrypto is not required.
  }

  await client.query(`

    CREATE TABLE IF NOT EXISTS services (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      name VARCHAR(255) NOT NULL UNIQUE,
      host VARCHAR(255) NOT NULL,
      port INTEGER NOT NULL,
      status VARCHAR(20) DEFAULT 'unknown',
      environment VARCHAR(50) DEFAULT 'production',
      region VARCHAR(50) DEFAULT 'us-east-1',
      last_heartbeat TIMESTAMPTZ,
      created_at TIMESTAMPTZ DEFAULT NOW(),
      updated_at TIMESTAMPTZ DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS metrics (
      time TIMESTAMPTZ NOT NULL,
      service_id UUID NOT NULL REFERENCES services(id) ON DELETE CASCADE,
      metric_type VARCHAR(50) NOT NULL,
      value DOUBLE PRECISION NOT NULL,
      unit VARCHAR(20),
      tags JSONB DEFAULT '{}'
    );

    CREATE TABLE IF NOT EXISTS health_checks (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      service_id UUID NOT NULL REFERENCES services(id) ON DELETE CASCADE,
      status VARCHAR(20) NOT NULL,
      response_time_ms DOUBLE PRECISION,
      error_message TEXT,
      checked_at TIMESTAMPTZ DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS alerts (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      service_id UUID REFERENCES services(id) ON DELETE CASCADE,
      alert_type VARCHAR(50) NOT NULL,
      severity VARCHAR(20) NOT NULL DEFAULT 'warning',
      message TEXT NOT NULL,
      metric_value DOUBLE PRECISION,
      threshold DOUBLE PRECISION,
      acknowledged BOOLEAN DEFAULT FALSE,
      acknowledged_by VARCHAR(255),
      created_at TIMESTAMPTZ DEFAULT NOW(),
      resolved_at TIMESTAMPTZ
    );

    CREATE TABLE IF NOT EXISTS alert_rules (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      service_id UUID REFERENCES services(id) ON DELETE CASCADE,
      metric_type VARCHAR(50) NOT NULL,
      condition VARCHAR(10) NOT NULL DEFAULT '>',
      threshold DOUBLE PRECISION NOT NULL,
      severity VARCHAR(20) NOT NULL DEFAULT 'warning',
      cooldown_minutes INTEGER DEFAULT 5,
      enabled BOOLEAN DEFAULT TRUE,
      created_at TIMESTAMPTZ DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS incidents (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      title VARCHAR(500) NOT NULL,
      description TEXT,
      severity VARCHAR(20) NOT NULL DEFAULT 'warning',
      status VARCHAR(20) NOT NULL DEFAULT 'investigating',
      services JSONB DEFAULT '[]',
      started_at TIMESTAMPTZ DEFAULT NOW(),
      resolved_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ DEFAULT NOW()
    );
  `);

  // Convert metrics to a hypertable when TimescaleDB is present; on plain
  // Postgres create_hypertable does not exist and metrics stays a table.
  try {
    await client.query(`
      SELECT create_hypertable('metrics', 'time', if_not_exists => TRUE);
    `);
  } catch (err: any) {
    logger.warn('Skipping hypertable conversion (TimescaleDB not available)', {
      error: err.message,
    });
  }

  // Create indexes
  await client.query(`
    CREATE INDEX IF NOT EXISTS idx_metrics_service_time ON metrics (service_id, time DESC);
    CREATE INDEX IF NOT EXISTS idx_metrics_type_time ON metrics (metric_type, time DESC);
    CREATE INDEX IF NOT EXISTS idx_health_checks_service ON health_checks (service_id, checked_at DESC);
    CREATE INDEX IF NOT EXISTS idx_alerts_service ON alerts (service_id, created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_alerts_severity ON alerts (severity, acknowledged, created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_incidents_status ON incidents (status, started_at DESC);
  `);
}

export async function query(text: string, params?: any[]): Promise<any> {
  const start = Date.now();
  const result = await getPool().query(text, params);
  const duration = Date.now() - start;

  if (duration > 1000) {
    logger.warn('Slow query detected', { duration, text: text.substring(0, 100) });
  }

  return result;
}

export async function getClient(): Promise<PoolClient> {
  return getPool().connect();
}

export async function closePool(): Promise<void> {
  if (pool) {
    await pool.end();
    logger.info('Database pool closed');
  }
}
