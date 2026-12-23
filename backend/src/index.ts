import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import http from 'http';
import { config } from './config';
import { logger } from './utils/logger';
import { initializeDatabase, isDatabaseAvailable } from './database/connection';
import { setDemoStoreEnabled, isDemoStoreEnabled } from './demo/store';
import { startDemoSimulator, stopDemoSimulator } from './simulator';
import { initWebSocketServer } from './api/websocket';
import { requestLogger, errorHandler, rateLimiter, apiKeyAuth } from './api/middleware';
import { metricCollector } from './ingestion/collector';
import { kafkaProducer } from './ingestion/kafka-producer';
import { kafkaConsumer } from './processing/kafka-consumer';
import { healthChecker } from './health/checker';

import metricsRouter from './api/routes/metrics';
import servicesRouter from './api/routes/services';
import alertsRouter from './api/routes/alerts';
import incidentsRouter from './api/routes/incidents';

const app = express();

// ── Middleware ─────────────────────────────────────────────
app.use(helmet());
// CORS_ORIGIN env: comma-separated allowlist, default '*' (public demo).
app.use(cors({ origin: config.corsOrigin, methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH'] }));
app.use(express.json({ limit: '10mb' }));
app.use(morgan('combined', { stream: { write: (msg) => logger.info(msg.trim()) } }));
app.use(requestLogger);
app.use(rateLimiter);
app.use(apiKeyAuth);

// ── Health endpoint ───────────────────────────────────────
app.get('/health', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'sentinel-backend',
    demo_mode: config.demoMode,
    database: isDemoStoreEnabled()
      ? 'in-memory'
      : isDatabaseAvailable()
        ? 'connected'
        : 'unavailable',
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
  });
});

// ── API Routes ────────────────────────────────────────────
app.use('/api/metrics', metricsRouter);
app.use('/api/services', servicesRouter);
app.use('/api/alerts', alertsRouter);
app.use('/api/incidents', incidentsRouter);

// ── Error handler ─────────────────────────────────────────
app.use(errorHandler);

// ── Server Bootstrap ──────────────────────────────────────
async function bootstrap(): Promise<void> {
  try {
    logger.info('Starting Sentinel Infrastructure Monitor...');

    // 1. Initialize database schema. In demo mode this is non-fatal: with
    //    no DATABASE_URL (or an unreachable one) the API serves the same
    //    shapes from the in-memory demo store instead of exiting.
    let databaseReady = false;
    if (config.demoMode && !config.database.configured) {
      logger.info('DEMO_MODE with no DATABASE_URL — using in-memory demo store');
    } else {
      try {
        await initializeDatabase();
        databaseReady = true;
        logger.info('Database initialized');
      } catch (err: any) {
        if (!config.demoMode) throw err;
        logger.warn('Database unavailable in demo mode — using in-memory demo store', {
          error: err.message,
        });
      }
    }
    const useInMemoryStore = config.demoMode && !databaseReady;
    setDemoStoreEnabled(useInMemoryStore);

    if (config.demoMode) {
      // 2-5 (demo). No Kafka, collector or health checker: the simulator
      // runs in-process, seeds the 26 services (DB or in-memory), ticks
      // metrics every 2s and owns service status + WS broadcasts.
      await startDemoSimulator(useInMemoryStore);
      logger.info(
        `Demo simulator started in-process (${useInMemoryStore ? 'in-memory store' : 'database'})`
      );
    } else {
      // 2. Connect Kafka producer
      try {
        await kafkaProducer.connect();
        logger.info('Kafka producer connected');
      } catch (err: any) {
        logger.warn('Kafka producer unavailable — running without streaming', { error: err.message });
      }

      // 3. Start Kafka consumer
      try {
        await kafkaConsumer.start();
        logger.info('Kafka consumer started');
      } catch (err: any) {
        logger.warn('Kafka consumer unavailable — running without processing', { error: err.message });
      }

      // 4. Start metric collector flush loop
      metricCollector.start();
      logger.info('Metric collector started');

      // 5. Start health checker cron
      healthChecker.start();
      logger.info('Health checker started');
    }

    // 6. Create HTTP server & attach WebSocket
    const server = http.createServer(app);
    initWebSocketServer(server);
    logger.info('WebSocket server initialized');

    // 7. Listen
    server.listen(config.port, () => {
      logger.info(`Sentinel backend listening on port ${config.port}`);
      logger.info(`WebSocket available at ws://localhost:${config.port}/ws`);
      logger.info(`Environment: ${config.nodeEnv}${config.demoMode ? ' (DEMO_MODE)' : ''}`);
    });

    // ── Graceful shutdown ───────────────────────────────────
    const shutdown = async (signal: string) => {
      logger.info(`Received ${signal} — shutting down gracefully...`);
      stopDemoSimulator();
      if (!config.demoMode) {
        healthChecker.stop();
        metricCollector.stop();
        await kafkaConsumer.stop();
        await kafkaProducer.disconnect();
      }
      server.close(() => {
        logger.info('Server closed');
        process.exit(0);
      });
      setTimeout(() => {
        logger.error('Forced shutdown after timeout');
        process.exit(1);
      }, 10000);
    };

    process.on('SIGTERM', () => shutdown('SIGTERM'));
    process.on('SIGINT', () => shutdown('SIGINT'));
  } catch (error: any) {
    logger.error('Bootstrap failed', { error: error.message, stack: error.stack });
    process.exit(1);
  }
}

bootstrap();

export default app;
