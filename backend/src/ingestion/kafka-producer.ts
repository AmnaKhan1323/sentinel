import { Kafka, Producer, CompressionTypes } from 'kafkajs';
import { config } from '../config';
import { logger } from '../utils/logger';
import { MetricInput } from '../models/types';

export class KafkaMetricProducer {
  private kafka: Kafka;
  private producer: Producer;
  private connected: boolean = false;

  constructor() {
    this.kafka = new Kafka({
      clientId: config.kafka.clientId,
      brokers: config.kafka.brokers,
      retry: {
        initialRetryTime: 300,
        retries: 10,
        maxRetryTime: 30000,
      },
    });
    this.producer = this.kafka.producer({
      allowAutoTopicCreation: true,
      transactionTimeout: 30000,
    });
  }

  async connect(): Promise<void> {
    try {
      await this.producer.connect();
      this.connected = true;
      logger.info('Kafka producer connected', { brokers: config.kafka.brokers });
    } catch (error: any) {
      logger.error('Failed to connect Kafka producer', { error: error.message });
      throw error;
    }
  }

  async sendMetrics(metrics: MetricInput[]): Promise<void> {
    if (!this.connected) {
      logger.warn('Kafka producer not connected, dropping metrics', { count: metrics.length });
      return;
    }

    try {
      const messages = metrics.map((metric) => ({
        key: metric.service_id,
        value: JSON.stringify({
          ...metric,
          timestamp: metric.timestamp || new Date().toISOString(),
        }),
        headers: {
          metric_type: metric.metric_type,
        },
      }));

      await this.producer.send({
        topic: config.kafka.metricsTopic,
        messages,
        compression: CompressionTypes.Snappy,
      });

      logger.debug(`Sent ${messages.length} metrics to Kafka`);
    } catch (error: any) {
      logger.error('Failed to send metrics to Kafka', {
        error: error.message,
        count: metrics.length,
      });
      throw error;
    }
  }

  async sendAlert(alert: Record<string, any>): Promise<void> {
    if (!this.connected) return;

    try {
      await this.producer.send({
        topic: config.kafka.alertsTopic,
        messages: [
          {
            key: alert.service_id || 'system',
            value: JSON.stringify(alert),
          },
        ],
      });
    } catch (error: any) {
      logger.error('Failed to send alert to Kafka', { error: error.message });
    }
  }

  async disconnect(): Promise<void> {
    try {
      await this.producer.disconnect();
      this.connected = false;
      logger.info('Kafka producer disconnected');
    } catch (error: any) {
      logger.error('Error disconnecting Kafka producer', { error: error.message });
    }
  }

  isConnected(): boolean {
    return this.connected;
  }
}

export const kafkaProducer = new KafkaMetricProducer();
