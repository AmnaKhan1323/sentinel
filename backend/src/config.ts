import dotenv from 'dotenv';

dotenv.config();

export const config = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: parseInt(process.env.PORT || '4000', 10),
  wsPort: parseInt(process.env.WS_PORT || '4001', 10),

  database: {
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
