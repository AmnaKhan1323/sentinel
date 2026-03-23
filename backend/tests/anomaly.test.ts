import { AnomalyDetector } from '../src/processing/anomaly-detector';
import { MetricInput } from '../src/models/types';

// Mock dependencies
jest.mock('../src/database/connection', () => ({
  query: jest.fn().mockResolvedValue({ rows: [{ id: 'test-alert-id' }] }),
}));

jest.mock('../src/api/websocket', () => ({
  broadcastMessage: jest.fn(),
}));

jest.mock('../src/utils/logger', () => ({
  logger: {
    info: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
    debug: jest.fn(),
  },
}));

jest.mock('../src/config', () => ({
  config: {
    anomaly: {
      windowSize: 10,
      zScoreThreshold: 3.0,
    },
    nodeEnv: 'test',
    logging: { level: 'silent' },
  },
}));

describe('AnomalyDetector', () => {
  let detector: AnomalyDetector;

  const createMetric = (value: number, serviceId = 'svc-1', metricType = 'latency'): MetricInput => ({
    service_id: serviceId,
    metric_type: metricType,
    value,
    unit: 'ms',
    tags: {},
  });

  beforeEach(() => {
    detector = new AnomalyDetector();
  });

  afterEach(() => {
    detector.reset();
  });

  describe('Rolling statistics', () => {
    it('should accumulate rolling stats for a service+metric key', async () => {
      for (let i = 0; i < 5; i++) {
        await detector.analyze(createMetric(100 + i));
      }

      const stats = detector.getStats('svc-1', 'latency');
      expect(stats).toBeDefined();
      expect(stats!.count).toBe(5);
      expect(stats!.mean).toBeCloseTo(102, 0);
    });

    it('should track separate stats for different services', async () => {
      for (let i = 0; i < 5; i++) {
        await detector.analyze(createMetric(50, 'svc-a'));
        await detector.analyze(createMetric(200, 'svc-b'));
      }

      const statsA = detector.getStats('svc-a', 'latency');
      const statsB = detector.getStats('svc-b', 'latency');

      expect(statsA!.mean).toBeCloseTo(50, 0);
      expect(statsB!.mean).toBeCloseTo(200, 0);
    });

    it('should track separate stats for different metric types', async () => {
      for (let i = 0; i < 5; i++) {
        await detector.analyze(createMetric(100, 'svc-1', 'latency'));
        await detector.analyze(createMetric(50, 'svc-1', 'cpu'));
      }

      const latStats = detector.getStats('svc-1', 'latency');
      const cpuStats = detector.getStats('svc-1', 'cpu');

      expect(latStats!.mean).toBeCloseTo(100, 0);
      expect(cpuStats!.mean).toBeCloseTo(50, 0);
    });
  });

  describe('Spike detection', () => {
    it('should not flag anomaly before window size is reached', async () => {
      const { query } = require('../src/database/connection');
      query.mockClear();

      // Feed fewer samples than windowSize (10)
      for (let i = 0; i < 8; i++) {
        await detector.analyze(createMetric(100));
      }

      // Even a huge spike should not trigger
      await detector.analyze(createMetric(99999));
      expect(query).not.toHaveBeenCalled();
    });

    it('should detect a large spike after window fills', async () => {
      const { query } = require('../src/database/connection');
      query.mockClear();

      // Fill the window with normal values
      for (let i = 0; i < 15; i++) {
        await detector.analyze(createMetric(100 + Math.random() * 5));
      }

      // Inject a huge spike
      await detector.analyze(createMetric(5000));

      // Should have inserted an alert
      expect(query).toHaveBeenCalledWith(
        expect.stringContaining('INSERT INTO alerts'),
        expect.any(Array)
      );
    });

    it('should respect alert cooldown', async () => {
      const { query } = require('../src/database/connection');
      query.mockClear();

      for (let i = 0; i < 15; i++) {
        await detector.analyze(createMetric(100));
      }

      // First spike triggers
      await detector.analyze(createMetric(5000));
      const callCountAfterFirst = query.mock.calls.length;

      // Second immediate spike should be suppressed by cooldown
      await detector.analyze(createMetric(5000));
      expect(query.mock.calls.length).toBe(callCountAfterFirst);
    });
  });

  describe('reset', () => {
    it('should clear all state', async () => {
      for (let i = 0; i < 10; i++) {
        await detector.analyze(createMetric(100));
      }

      expect(detector.getStats('svc-1', 'latency')).toBeDefined();

      detector.reset();

      expect(detector.getStats('svc-1', 'latency')).toBeUndefined();
    });
  });

  describe('Welford algorithm correctness', () => {
    it('should compute variance consistent with naive method', async () => {
      const values = [10, 20, 30, 40, 50, 60, 70, 80, 90, 100];

      for (const v of values) {
        await detector.analyze(createMetric(v, 'svc-w', 'cpu'));
      }

      const stats = detector.getStats('svc-w', 'cpu')!;
      const naiveMean = values.reduce((a, b) => a + b, 0) / values.length;
      const naiveVariance =
        values.reduce((sum, v) => sum + Math.pow(v - naiveMean, 2), 0) / (values.length - 1);

      expect(stats.mean).toBeCloseTo(naiveMean, 4);
      const welfordVariance = stats.m2 / (stats.count - 1);
      expect(welfordVariance).toBeCloseTo(naiveVariance, 4);
    });
  });
});
