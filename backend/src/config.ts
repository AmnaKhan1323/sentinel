import dotenv from 'dotenv';

dotenv.config();

// CORS_ORIGIN: comma-separated allowlist, e.g.
// CORS_ORIGIN=https://sentinel.vercel.app,http://localhost:3000
// Unset (or "*") allows any origin — fine for the public demo, set it in production.
const corsOrigins = (process.env.CORS_ORIGIN || '*')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

export const config = {
  nodeEnv: process.env.NODE_ENV || 'development',
  // Demo mode (free-tier hosting): no Kafka/Redis required, the metric
  // simulator runs in-process, API-key auth is bypassed (the dashboard sends
  // no key), and if no database is reachable the API serves the same shapes
  // from an in-memory store seeded with the 26 demo services.
  demoMode: process.env.DEMO_MODE === 'true',
  port: parseInt(process.env.PORT || '4000', 10),
  wsPort: parseInt(process.env.WS_PORT || '4001', 10),
  corsOrigin: (corsOrigins.length === 1 && corsOrigins[0] === '*'
    ? '*'
    : corsOrigins) as string | string[],

  database: {
    // True only when DATABASE_URL was explicitly provided. In demo mode an
    // unset DATABASE_URL means "run fully in-memory" instead of trying (and
    // failing) to reach the localhost default below.
    configured: Boolean(process.env.DATABASE_URL),
    url: process.env.DATABASE_URL || 'postgresql://sentinel_user:sentinel_pass_2024@localhost:5432/sentinel',
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '5432', 10),
    name: process.env.DB_NAME || 'sentinel',
    user: process.env.DB_USER || 'sentinel_user',
    password: process.env.DB_PASSWORD || 'sentinel_pass_2024',
    maxConnections: parseInt(process.env.DB_MAX_CONNECTIONS || '20', 10),
  },

  kafka: {
    brokers: (process.env.KAFKA_BROKERS || 'localhost:9092').split(','),
    clientId: process.env.KAFKA_CLIENT_ID || 'sentinel-backend',
    groupId: process.env.KAFKA_GROUP_ID || 'sentinel-processors',
    metricsTopic: 'sentinel-metrics',
    alertsTopic: 'sentinel-alerts',
  },

  redis: {
    url: process.env.REDIS_URL || 'redis://localhost:6379',
  },

  api: {
    apiKey: process.env.API_KEY || 'sentinel-api-key-change-me',
    rateLimitWindowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS || '60000', 10),
    rateLimitMaxRequests: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS || '1000', 10),
  },

  healthCheck: {
    intervalMs: parseInt(process.env.HEALTH_CHECK_INTERVAL_MS || '30000', 10),
    timeoutMs: parseInt(process.env.HEALTH_CHECK_TIMEOUT_MS || '5000', 10),
  },

  ingestion: {
    flushIntervalMs: parseInt(process.env.METRIC_FLUSH_INTERVAL_MS || '5000', 10),
    batchSize: parseInt(process.env.METRIC_BATCH_SIZE || '500', 10),
  },

  anomaly: {
    zScoreThreshold: parseFloat(process.env.ANOMALY_ZSCORE_THRESHOLD || '3.0'),
    windowSize: parseInt(process.env.ANOMALY_WINDOW_SIZE || '100', 10),
  },

  logging: {
    level: process.env.LOG_LEVEL || 'info',
  },
} as const;

export type Config = typeof config;
