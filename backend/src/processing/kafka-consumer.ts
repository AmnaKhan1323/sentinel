import { Kafka, Consumer, EachBatchPayload } from 'kafkajs';
import { config } from '../config';
import { logger } from '../utils/logger';
import { query } from '../database/connection';
import { MetricInput } from '../models/types';
import { anomalyDetector } from '../processing/anomaly-detector';
import { chunk } from '../utils/helpers';

export class KafkaMetricConsumer {
  private kafka: Kafka;
  private consumer: Consumer;
  private running: boolean = false;

  constructor() {
    this.kafka = new Kafka({
      clientId: `${config.kafka.clientId}-consumer`,
      brokers: config.kafka.brokers,
      retry: {
        initialRetryTime: 300,
        retries: 10,
      },
    });
    this.consumer = this.kafka.consumer({
      groupId: config.kafka.groupId,
      sessionTimeout: 30000,
      heartbeatInterval: 3000,
    });
  }

  async start(): Promise<void> {
    try {
      await this.consumer.connect();
      await this.consumer.subscribe({
        topic: config.kafka.metricsTopic,
        fromBeginning: false,
      });

      this.running = true;

      await this.consumer.run({
        eachBatchAutoResolve: true,
        eachBatch: async (payload: EachBatchPayload) => {
          const { batch, resolveOffset, heartbeat } = payload;
          const metrics: MetricInput[] = [];

          for (const message of batch.messages) {
            if (message.value) {
              try {
                const metric = JSON.parse(message.value.toString()) as MetricInput;
                metrics.push(metric);
              } catch (err) {
                logger.warn('Failed to parse metric message', {
                  offset: message.offset,
                });
              }
            }
            resolveOffset(message.offset);
          }

          if (metrics.length > 0) {
            await this.processMetrics(metrics);
          }

          await heartbeat();
        },
      });

      logger.info('Kafka consumer started', {
        topic: config.kafka.metricsTopic,
        groupId: config.kafka.groupId,
      });
    } catch (error: any) {
      logger.error('Failed to start Kafka consumer', { error: error.message });
      throw error;
    }
  }

  private async processMetrics(metrics: MetricInput[]): Promise<void> {
    // Batch insert into TimescaleDB
    const batches = chunk(metrics, 500);

    for (const batch of batches) {
      try {
        await this.batchInsert(batch);

        // Run anomaly detection on each metric
        for (const metric of batch) {
          await anomalyDetector.analyze(metric);
        }
      } catch (error: any) {
        logger.error('Failed to process metric batch', {
          error: error.message,
          count: batch.length,
        });
      }
    }
  }

  private async batchInsert(metrics: MetricInput[]): Promise<void> {
    if (metrics.length === 0) return;

    const values: any[] = [];
    const placeholders: string[] = [];
    let paramIndex = 1;

    for (const metric of metrics) {
      placeholders.push(
        `($${paramIndex}, $${paramIndex + 1}, $${paramIndex + 2}, $${paramIndex + 3}, $${paramIndex + 4}, $${paramIndex + 5})`
      );
      values.push(
        metric.timestamp || new Date().toISOString(),
        metric.service_id,
        metric.metric_type,
        metric.value,
        metric.unit || null,
        JSON.stringify(metric.tags || {})
      );
      paramIndex += 6;
    }

    const sql = `
      INSERT INTO metrics (time, service_id, metric_type, value, unit, tags)
      VALUES ${placeholders.join(', ')}
    `;

    await query(sql, values);
    logger.debug(`Inserted ${metrics.length} metrics into TimescaleDB`);
  }

  async stop(): Promise<void> {
    this.running = false;
    try {
      await this.consumer.disconnect();
      logger.info('Kafka consumer disconnected');
    } catch (error: any) {
      logger.error('Error disconnecting Kafka consumer', { error: error.message });
    }
  }

  isRunning(): boolean {
    return this.running;
  }
}

export const kafkaConsumer = new KafkaMetricConsumer();
