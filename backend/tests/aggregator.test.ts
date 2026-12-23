import { MetricAggregator } from '../src/processing/aggregator';

// Mock database
const mockQuery = jest.fn();
jest.mock('../src/database/connection', () => ({
  query: (...args: any[]) => mockQuery(...args),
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
    nodeEnv: 'test',
    logging: { level: 'silent' },
  },
}));

describe('MetricAggregator', () => {
  let aggregator: MetricAggregator;

  beforeEach(() => {
    aggregator = new MetricAggregator();
    mockQuery.mockReset();
  });

  describe('getDashboardStats', () => {
    it('should return combined stats from all queries', async () => {
      mockQuery
        .mockResolvedValueOnce({
          rows: [{ total_services: '26', healthy_count: '22', degraded_count: '3', down_count: '1' }],
        })
        .mockResolvedValueOnce({
          rows: [{ avg_latency: '85.5', total_requests: '50000' }],
        })
        .mockResolvedValueOnce({
          rows: [{ throughput: '1250.75' }],
        })
        .mockResolvedValueOnce({
          rows: [{ active_alerts: '5' }],
        })
        .mockResolvedValueOnce({
          rows: [{ active_incidents: '2' }],
        });

      const stats = await aggregator.getDashboardStats();

      expect(stats.total_services).toBe(26);
      expect(stats.healthy_count).toBe(22);
      expect(stats.degraded_count).toBe(3);
      expect(stats.down_count).toBe(1);
      expect(stats.avg_latency).toBeCloseTo(85.5, 1);
      expect(stats.total_requests).toBe(50000);
      expect(stats.throughput).toBeCloseTo(1250.75, 2);
      expect(stats.active_alerts).toBe(5);
      expect(stats.active_incidents).toBe(2);
    });

    it('should return zeros on database failure', async () => {
      mockQuery.mockRejectedValue(new Error('Connection refused'));

      const stats = await aggregator.getDashboardStats();

      expect(stats.total_services).toBe(0);
      expect(stats.healthy_count).toBe(0);
      expect(stats.avg_latency).toBe(0);
    });

    it('should handle null/undefined values gracefully', async () => {
      mockQuery
        .mockResolvedValueOnce({
          rows: [{ total_services: '0', healthy_count: '0', degraded_count: '0', down_count: '0' }],
        })
        .mockResolvedValueOnce({
          rows: [{ avg_latency: null, total_requests: '0' }],
        })
        .mockResolvedValueOnce({
          rows: [{ throughput: null }],
        })
        .mockResolvedValueOnce({
          rows: [{ active_alerts: '0' }],
        })
        .mockResolvedValueOnce({
          rows: [{ active_incidents: '0' }],
        });

      const stats = await aggregator.getDashboardStats();

      expect(stats.avg_latency).toBe(0);
      expect(stats.throughput).toBe(0);
    });
  });

  describe('getPercentiles', () => {
    it('should return parsed percentile data', async () => {
      mockQuery.mockResolvedValueOnce({
        rows: [
          { time: '2025-01-01T00:00:00Z', p50: '45.2', p95: '120.8', p99: '350.1' },
          { time: '2025-01-01T00:05:00Z', p50: '48.0', p95: '130.5', p99: '380.0' },
        ],
      });

      const result = await aggregator.getPercentiles('svc-1', 'latency', '1h');

      expect(result).toHaveLength(2);
      expect(result[0].p50).toBeCloseTo(45.2, 1);
      expect(result[0].p95).toBeCloseTo(120.8, 1);
      expect(result[0].p99).toBeCloseTo(350.1, 1);
      expect(result[1].p50).toBeCloseTo(48.0, 1);
    });

    it('should return empty array on error', async () => {
      mockQuery.mockRejectedValue(new Error('Query failed'));

      const result = await aggregator.getPercentiles('svc-1', 'latency', '1h');

      expect(result).toEqual([]);
    });

    it('should handle different time ranges', async () => {
      mockQuery.mockResolvedValue({ rows: [] });

      await aggregator.getPercentiles('svc-1', 'latency', '6h');
      await aggregator.getPercentiles('svc-1', 'latency', '24h');
      await aggregator.getPercentiles('svc-1', 'latency', '7d');

      expect(mockQuery).toHaveBeenCalledTimes(3);
    });
  });

  describe('getServiceOverview', () => {
    it('should return enriched service data', async () => {
      mockQuery.mockResolvedValueOnce({
        rows: [
          {
            id: 'svc-1',
            name: 'api-gateway',
            host: '10.0.1.10',
            port: 8080,
            status: 'healthy',
            environment: 'production',
            region: 'us-east-1',
            avg_latency: '45.5',
            error_rate: '0.3',
            request_count: '1500',
            uptime_percentage: '99.95',
          },
        ],
      });

      const overview = await aggregator.getServiceOverview();

      expect(overview).toHaveLength(1);
      expect(overview[0].name).toBe('api-gateway');
      expect(overview[0].avg_latency).toBeCloseTo(45.5, 1);
      expect(overview[0].error_rate).toBeCloseTo(0.3, 1);
      expect(overview[0].request_count).toBe(1500);
      expect(overview[0].uptime_percentage).toBeCloseTo(99.95, 2);
    });

    it('should default uptime to 100 when null', async () => {
      mockQuery.mockResolvedValueOnce({
        rows: [
          {
            id: 'svc-1',
            name: 'new-service',
            avg_latency: null,
            error_rate: null,
            request_count: null,
            uptime_percentage: null,
          },
        ],
      });

      const overview = await aggregator.getServiceOverview();

      expect(overview[0].avg_latency).toBe(0);
      expect(overview[0].uptime_percentage).toBe(100);
    });

    it('should return empty array on failure', async () => {
      mockQuery.mockRejectedValue(new Error('DB error'));

      const overview = await aggregator.getServiceOverview();

      expect(overview).toEqual([]);
    });
  });

  describe('getServiceMetrics', () => {
    it('should query metrics for a service', async () => {
      mockQuery.mockResolvedValueOnce({
        rows: [
          {
            time: '2025-01-01T00:00:00Z',
            metric_type: 'latency',
            avg_value: '85.3',
            min_value: '20.1',
            max_value: '450.9',
            sample_count: '120',
          },
        ],
      });

      const metrics = await aggregator.getServiceMetrics('svc-1', 'latency', '1h');

      expect(metrics).toHaveLength(1);
      expect(mockQuery).toHaveBeenCalledWith(
        expect.stringContaining('to_timestamp(floor(extract(epoch from time)'),
        expect.arrayContaining(['svc-1'])
      );
    });

    it('should query all metric types when type is not specified', async () => {
      mockQuery.mockResolvedValueOnce({ rows: [] });

      await aggregator.getServiceMetrics('svc-1', undefined, '1h');

      const queryStr = mockQuery.mock.calls[0][0];
      expect(queryStr).not.toContain('metric_type = $4');
    });
  });
});
