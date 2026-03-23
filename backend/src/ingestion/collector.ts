import { z } from 'zod';
import { config } from '../config';
import { logger } from '../utils/logger';
import { MetricInput } from '../models/types';
import { kafkaProducer } from './kafka-producer';

const metricSchema = z.object({
  service_id: z.string().uuid(),
  metric_type: z.enum(['latency', 'cpu', 'memory', 'error_rate', 'request_count', 'throughput']),
  value: z.number().finite(),
  unit: z.string().optional(),
  tags: z.record(z.any()).optional(),
  timestamp: z.string().datetime().optional(),
});

const metricBatchSchema = z.object({
  metrics: z.array(metricSchema).min(1).max(10000),
});

export class MetricCollector {
  private buffer: MetricInput[] = [];
  private flushInterval: NodeJS.Timeout | null = null;
  private totalIngested: number = 0;
  private lastFlushTime: number = Date.now();

  start(): void {
    this.flushInterval = setInterval(() => {
      this.flush();
    }, config.ingestion.flushIntervalMs);

    logger.info('MetricCollector started', {
      flushIntervalMs: config.ingestion.flushIntervalMs,
      batchSize: config.ingestion.batchSize,
    });
  }

  stop(): void {
    if (this.flushInterval) {
      clearInterval(this.flushInterval);
      this.flushInterval = null;
    }
    // Final flush
    this.flush();
    logger.info('MetricCollector stopped', { totalIngested: this.totalIngested });
  }

  ingest(data: any): { accepted: number; errors: string[] } {
    const errors: string[] = [];

    // Handle single metric or batch
    const metricsArray = Array.isArray(data.metrics) ? data.metrics : [data];

    let accepted = 0;
    for (const raw of metricsArray) {
      const result = metricSchema.safeParse(raw);
      if (result.success) {
        this.buffer.push({
          ...result.data,
          timestamp: result.data.timestamp || new Date().toISOString(),
        });
        accepted++;
      } else {
        errors.push(
          `Invalid metric: ${result.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join(', ')}`
        );
      }
    }

    this.totalIngested += accepted;

    // Flush if buffer exceeds batch size
    if (this.buffer.length >= config.ingestion.batchSize) {
      this.flush();
    }

    return { accepted, errors };
  }

  validateBatch(data: any): z.SafeParseReturnType<any, any> {
    return metricBatchSchema.safeParse(data);
  }

  private async flush(): Promise<void> {
    if (this.buffer.length === 0) return;

    const batch = this.buffer.splice(0, config.ingestion.batchSize);
    const now = Date.now();
    const timeSinceLastFlush = now - this.lastFlushTime;
    this.lastFlushTime = now;

    try {
      await kafkaProducer.sendMetrics(batch);
      logger.debug('Flushed metric batch', {
        count: batch.length,
        intervalMs: timeSinceLastFlush,
        bufferRemaining: this.buffer.length,
      });
    } catch (error: any) {
      // Re-add failed metrics to buffer for retry
      this.buffer.unshift(...batch);
      logger.error('Failed to flush metrics', {
        error: error.message,
        count: batch.length,
      });
    }
  }

  getStats(): { totalIngested: number; bufferSize: number } {
    return {
      totalIngested: this.totalIngested,
      bufferSize: this.buffer.length,
    };
  }
}

export const metricCollector = new MetricCollector();
