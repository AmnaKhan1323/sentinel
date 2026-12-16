import { config } from '../config';
import { logger } from '../utils/logger';
import { getPool } from '../database/connection';
import { serviceSeeds } from '../database/seed';
import { demoStore } from '../demo/store';
import { broadcastMessage } from '../api/websocket';
import { sleep, roundTo } from '../utils/helpers';
import { ServiceStatus, MetricType } from '../models/types';
import dotenv from 'dotenv';

dotenv.config();

// ── Service Simulation Profiles ───────────────────────────
export interface ServiceProfile {
  name: string;
  baseLatency: number;
  latencyJitter: number;
  baseCpu: number;
  baseMemory: number;
  baseErrorRate: number;
  baseThroughput: number;
  failureProbability: number;
  degradationProbability: number;
}

/** The 26 simulated service profiles (names match database/seed.ts). */
export const serviceProfiles: ServiceProfile[] = [
  { name: 'api-gateway', baseLatency: 45, latencyJitter: 15, baseCpu: 35, baseMemory: 55, baseErrorRate: 0.5, baseThroughput: 2400, failureProbability: 0.002, degradationProbability: 0.01 },
  { name: 'auth-service', baseLatency: 65, latencyJitter: 20, baseCpu: 28, baseMemory: 42, baseErrorRate: 0.3, baseThroughput: 1800, failureProbability: 0.003, degradationProbability: 0.015 },
  { name: 'user-service', baseLatency: 38, latencyJitter: 12, baseCpu: 22, baseMemory: 38, baseErrorRate: 0.2, baseThroughput: 1500, failureProbability: 0.001, degradationProbability: 0.008 },
  { name: 'payment-service', baseLatency: 120, latencyJitter: 40, baseCpu: 40, baseMemory: 60, baseErrorRate: 0.8, baseThroughput: 800, failureProbability: 0.005, degradationProbability: 0.02 },
  { name: 'order-service', baseLatency: 85, latencyJitter: 25, baseCpu: 32, baseMemory: 50, baseErrorRate: 0.4, baseThroughput: 1200, failureProbability: 0.003, degradationProbability: 0.012 },
  { name: 'inventory-service', baseLatency: 50, latencyJitter: 18, baseCpu: 25, baseMemory: 45, baseErrorRate: 0.3, baseThroughput: 1100, failureProbability: 0.002, degradationProbability: 0.01 },
  { name: 'shipping-service', baseLatency: 95, latencyJitter: 30, baseCpu: 30, baseMemory: 48, baseErrorRate: 0.5, baseThroughput: 600, failureProbability: 0.004, degradationProbability: 0.015 },
  { name: 'notification-service', baseLatency: 30, latencyJitter: 10, baseCpu: 18, baseMemory: 32, baseErrorRate: 0.2, baseThroughput: 2000, failureProbability: 0.001, degradationProbability: 0.005 },
  { name: 'analytics-service', baseLatency: 150, latencyJitter: 50, baseCpu: 65, baseMemory: 75, baseErrorRate: 0.6, baseThroughput: 500, failureProbability: 0.003, degradationProbability: 0.02 },
  { name: 'search-service', baseLatency: 55, latencyJitter: 20, baseCpu: 45, baseMemory: 58, baseErrorRate: 0.3, baseThroughput: 1400, failureProbability: 0.002, degradationProbability: 0.01 },
  { name: 'recommendation-service', baseLatency: 180, latencyJitter: 60, baseCpu: 70, baseMemory: 80, baseErrorRate: 0.7, baseThroughput: 400, failureProbability: 0.004, degradationProbability: 0.025 },
  { name: 'catalog-service', baseLatency: 42, latencyJitter: 14, baseCpu: 20, baseMemory: 36, baseErrorRate: 0.2, baseThroughput: 1600, failureProbability: 0.001, degradationProbability: 0.008 },
  { name: 'cart-service', baseLatency: 35, latencyJitter: 10, baseCpu: 22, baseMemory: 34, baseErrorRate: 0.2, baseThroughput: 1300, failureProbability: 0.002, degradationProbability: 0.008 },
  { name: 'pricing-service', baseLatency: 60, latencyJitter: 22, baseCpu: 28, baseMemory: 40, baseErrorRate: 0.3, baseThroughput: 900, failureProbability: 0.002, degradationProbability: 0.01 },
  { name: 'email-service', baseLatency: 200, latencyJitter: 80, baseCpu: 15, baseMemory: 28, baseErrorRate: 1.0, baseThroughput: 300, failureProbability: 0.005, degradationProbability: 0.03 },
  { name: 'sms-service', baseLatency: 250, latencyJitter: 100, baseCpu: 12, baseMemory: 25, baseErrorRate: 1.2, baseThroughput: 200, failureProbability: 0.006, degradationProbability: 0.035 },
  { name: 'file-storage-service', baseLatency: 80, latencyJitter: 30, baseCpu: 35, baseMemory: 65, baseErrorRate: 0.4, baseThroughput: 700, failureProbability: 0.003, degradationProbability: 0.015 },
  { name: 'cache-service', baseLatency: 5, latencyJitter: 3, baseCpu: 50, baseMemory: 85, baseErrorRate: 0.1, baseThroughput: 5000, failureProbability: 0.001, degradationProbability: 0.005 },
  { name: 'queue-service', baseLatency: 12, latencyJitter: 5, baseCpu: 30, baseMemory: 55, baseErrorRate: 0.1, baseThroughput: 3500, failureProbability: 0.001, degradationProbability: 0.005 },
  { name: 'logging-service', baseLatency: 20, latencyJitter: 8, baseCpu: 40, baseMemory: 60, baseErrorRate: 0.2, baseThroughput: 4000, failureProbability: 0.001, degradationProbability: 0.005 },
  { name: 'config-service', baseLatency: 15, latencyJitter: 5, baseCpu: 10, baseMemory: 20, baseErrorRate: 0.1, baseThroughput: 500, failureProbability: 0.001, degradationProbability: 0.003 },
  { name: 'audit-service', baseLatency: 25, latencyJitter: 8, baseCpu: 18, baseMemory: 30, baseErrorRate: 0.2, baseThroughput: 800, failureProbability: 0.001, degradationProbability: 0.005 },
  { name: 'rate-limiter-service', baseLatency: 8, latencyJitter: 3, baseCpu: 15, baseMemory: 25, baseErrorRate: 0.1, baseThroughput: 6000, failureProbability: 0.001, degradationProbability: 0.003 },
  { name: 'cdn-service', baseLatency: 10, latencyJitter: 5, baseCpu: 20, baseMemory: 35, baseErrorRate: 0.1, baseThroughput: 8000, failureProbability: 0.001, degradationProbability: 0.005 },
  { name: 'webhook-service', baseLatency: 110, latencyJitter: 40, baseCpu: 22, baseMemory: 35, baseErrorRate: 0.6, baseThroughput: 600, failureProbability: 0.004, degradationProbability: 0.02 },
  { name: 'scheduler-service', baseLatency: 18, latencyJitter: 6, baseCpu: 12, baseMemory: 22, baseErrorRate: 0.1, baseThroughput: 300, failureProbability: 0.001, degradationProbability: 0.005 },
];

// ── Noise & Anomaly Generators ────────────────────────────
function gaussian(): number {
  let u = 0, v = 0;
  while (u === 0) u = Math.random();
  while (v === 0) v = Math.random();
  return Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v);
}

function jitter(base: number, spread: number): number {
  return Math.max(0, base + gaussian() * spread);
}

function shouldOccur(probability: number): boolean {
  return Math.random() < probability;
}

// ── Simulator ─────────────────────────────────────────────
export class MetricSimulator {
  private serviceIds: Map<string, string> = new Map();
  private running = false;
  private tickCount = 0;
  private degradedServices: Set<string> = new Set();
  private downServices: Set<string> = new Set();

  /**
   * @param inMemory Demo mode without a database: seed/tick the in-memory
   *   store instead of Postgres. With a database, initialize() seeds the
   *   26 services (idempotently) and ticks write metrics/status to it.
   */
  constructor(private readonly inMemory: boolean = false) {}

  async initialize(): Promise<void> {
    if (this.inMemory) {
      demoStore.ensureSeeded(serviceProfiles);
      this.serviceIds = demoStore.serviceIdByName();
      logger.info(`Simulator loaded ${this.serviceIds.size} services (in-memory demo store)`);
      return;
    }
    const pool = getPool();
    for (const seed of serviceSeeds) {
      await pool.query(
        `INSERT INTO services (name, host, port, status, environment, region, last_heartbeat)
         VALUES ($1, $2, $3, 'healthy', $4, $5, NOW())
         ON CONFLICT (name) DO NOTHING`,
        [seed.name, seed.host, seed.port, seed.environment, seed.region]
      );
    }
    const result = await pool.query('SELECT id, name FROM services ORDER BY name');
    for (const row of result.rows) {
      this.serviceIds.set(row.name, row.id);
    }
    logger.info(`Simulator loaded ${this.serviceIds.size} services`);
  }

  async start(): Promise<void> {
    this.running = true;
    logger.info('Metric simulator started — generating synthetic telemetry');

    while (this.running) {
      await this.tick();
      this.tickCount++;
      await sleep(2000); // generate metrics every 2 seconds
    }
  }

  stop(): void {
    this.running = false;
    logger.info('Metric simulator stopped');
  }

  private async tick(): Promise<void> {
    const pool = this.inMemory ? null : getPool();
    const now = new Date().toISOString();
    const batchValues: any[] = [];
    const batchPlaceholders: string[] = [];
    let paramIndex = 1;

    for (const profile of serviceProfiles) {
      const serviceId = this.serviceIds.get(profile.name);
      if (!serviceId) continue;

      // Determine service state transitions
      this.updateServiceState(profile);

      const isDown = this.downServices.has(profile.name);
      const isDegraded = this.degradedServices.has(profile.name);

      // Generate metrics for each type
      const latency = isDown
        ? 0
        : isDegraded
          ? jitter(profile.baseLatency * 3, profile.latencyJitter * 4)
          : jitter(profile.baseLatency, profile.latencyJitter);

      const cpu = isDown
        ? 0
        : isDegraded
          ? jitter(profile.baseCpu * 1.8, 10)
          : jitter(profile.baseCpu, 8);

      const memory = isDown
        ? 0
        : isDegraded
          ? jitter(profile.baseMemory * 1.3, 5)
          : jitter(profile.baseMemory, 5);

      const errorRate = isDown
        ? 100
        : isDegraded
          ? jitter(profile.baseErrorRate * 5, 2)
          : jitter(profile.baseErrorRate, 0.5);

      const throughput = isDown
        ? 0
        : isDegraded
          ? jitter(profile.baseThroughput * 0.3, profile.baseThroughput * 0.1)
          : jitter(profile.baseThroughput, profile.baseThroughput * 0.15);

      const requestCount = isDown
        ? 0
        : isDegraded
          ? Math.floor(jitter(profile.baseThroughput * 0.2, 20))
          : Math.floor(jitter(profile.baseThroughput * 0.5, 50));

      const metrics = [
        { type: MetricType.Latency, value: roundTo(Math.max(0, latency), 2), unit: 'ms' },
        { type: MetricType.CPU, value: roundTo(Math.min(100, Math.max(0, cpu)), 2), unit: '%' },
        { type: MetricType.Memory, value: roundTo(Math.min(100, Math.max(0, memory)), 2), unit: '%' },
        { type: MetricType.ErrorRate, value: roundTo(Math.min(100, Math.max(0, errorRate)), 2), unit: '%' },
        { type: MetricType.Throughput, value: roundTo(Math.max(0, throughput), 2), unit: 'req/s' },
        { type: MetricType.RequestCount, value: Math.max(0, requestCount), unit: 'count' },
      ];

      const status: ServiceStatus = isDown
        ? ServiceStatus.Down
        : isDegraded
          ? ServiceStatus.Degraded
          : ServiceStatus.Healthy;

      if (this.inMemory) {
        demoStore.recordTick(
          profile.name,
          status,
          Object.fromEntries(metrics.map((m) => [m.type, m.value])),
          new Date(now)
        );
      } else {
        for (const m of metrics) {
          batchPlaceholders.push(
            `($${paramIndex}, $${paramIndex + 1}, $${paramIndex + 2}, $${paramIndex + 3}, $${paramIndex + 4}, $${paramIndex + 5})`
          );
          batchValues.push(now, serviceId, m.type, m.value, m.unit, JSON.stringify({}));
          paramIndex += 6;
        }

        // Update service status in DB
        await pool!.query(
          'UPDATE services SET status = $1, last_heartbeat = NOW(), updated_at = NOW() WHERE id = $2',
          [status, serviceId]
        );
      }

      // Broadcast real-time metric update
      broadcastMessage({
        type: 'metric-update',
        payload: {
          service_id: serviceId,
          service_name: profile.name,
          status,
          latency: roundTo(Math.max(0, latency), 2),
          cpu: roundTo(Math.min(100, Math.max(0, cpu)), 2),
          memory: roundTo(Math.min(100, Math.max(0, memory)), 2),
          error_rate: roundTo(Math.min(100, Math.max(0, errorRate)), 2),
          throughput: roundTo(Math.max(0, throughput), 2),
        },
        timestamp: now,
      });
    }

    // Batch insert all metrics
    if (pool && batchPlaceholders.length > 0) {
      try {
        await pool.query(
          `INSERT INTO metrics (time, service_id, metric_type, value, unit, tags) VALUES ${batchPlaceholders.join(', ')}`,
          batchValues
        );
      } catch (error: any) {
        logger.error('Simulator batch insert failed', { error: error.message });
      }
    }

    if (this.tickCount % 15 === 0) {
      logger.debug(`Simulator tick #${this.tickCount} — ${serviceProfiles.length} services, ${batchPlaceholders.length} metrics`);
    }
  }

  private updateServiceState(profile: ServiceProfile): void {
    // Random recovery for down services
    if (this.downServices.has(profile.name) && shouldOccur(0.05)) {
      this.downServices.delete(profile.name);
      this.degradedServices.add(profile.name);
      logger.info(`Service recovering: ${profile.name} (down → degraded)`);
    }

    // Random recovery for degraded services
    if (this.degradedServices.has(profile.name) && shouldOccur(0.1)) {
      this.degradedServices.delete(profile.name);
      logger.info(`Service recovered: ${profile.name} (degraded → healthy)`);
    }

    // Random failures
    if (!this.downServices.has(profile.name) && shouldOccur(profile.failureProbability)) {
      this.downServices.add(profile.name);
      this.degradedServices.delete(profile.name);
      logger.warn(`Service failure: ${profile.name} → DOWN`);
    }

    // Random degradations
    if (
      !this.downServices.has(profile.name) &&
      !this.degradedServices.has(profile.name) &&
      shouldOccur(profile.degradationProbability)
    ) {
      this.degradedServices.add(profile.name);
      logger.warn(`Service degradation: ${profile.name} → DEGRADED`);
    }
  }
}

let demoSimulator: MetricSimulator | null = null;

/**
 * Start the simulator inside the backend process (demo mode). Ticks every
 * 2s, updates service status/metrics (DB or in-memory store) and broadcasts
 * `metric-update` over the shared WebSocket server.
 */
export async function startDemoSimulator(inMemory: boolean): Promise<MetricSimulator> {
  if (demoSimulator) return demoSimulator;
  demoSimulator = new MetricSimulator(inMemory);
  await demoSimulator.initialize();
  // start() loops until stop(); run it without blocking server bootstrap.
  demoSimulator.start().catch((error: any) =>
    logger.error('Demo simulator stopped with error', { error: error.message })
  );
  return demoSimulator;
}

export function stopDemoSimulator(): void {
  demoSimulator?.stop();
  demoSimulator = null;
}

// ── Main (standalone: `npm run simulate`) ─────────────────
async function main(): Promise<void> {
  const simulator = new MetricSimulator();

  try {
    await simulator.initialize();
    logger.info('Simulator initialized — press Ctrl+C to stop');

    process.on('SIGINT', () => {
      simulator.stop();
      process.exit(0);
    });
    process.on('SIGTERM', () => {
      simulator.stop();
      process.exit(0);
    });

    await simulator.start();
  } catch (error: any) {
    logger.error('Simulator error', { error: error.message });
    process.exit(1);
  }
}

// Only auto-run when executed directly, not when imported by the backend
// for in-process demo mode.
if (require.main === module) {
  main();
}
