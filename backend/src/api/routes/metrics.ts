import { Router, Request, Response } from 'express';
import { metricCollector } from '../../ingestion/collector';
import { metricAggregator } from '../../processing/aggregator';
import { logger } from '../../utils/logger';
import { config } from '../../config';
import { demoStore, isDemoStoreEnabled } from '../../demo/store';

const router = Router();

// POST /ingest - Ingest metrics from services
router.post('/ingest', (req: Request, res: Response) => {
  try {
    // Demo mode has no Kafka/collector: accept into the in-memory store
    // when active, otherwise acknowledge without buffering for Kafka.
    if (config.demoMode) {
      const metrics = Array.isArray(req.body?.metrics) ? req.body.metrics : [req.body];
      let accepted = 0;
      for (const metric of metrics) {
        if (!metric?.service_id || !metric?.metric_type || typeof metric.value !== 'number') {
          continue;
        }
        if (!isDemoStoreEnabled() ||
            demoStore.ingestMetric(metric.service_id, metric.metric_type, metric.value)) {
          accepted++;
        }
      }
      res.status(202).json({ accepted, errors: [], message: `Accepted ${accepted} metrics` });
      return;
    }
    const result = metricCollector.ingest(req.body);
    res.status(202).json({
      accepted: result.accepted,
      errors: result.errors,
      message: `Accepted ${result.accepted} metrics`,
    });
  } catch (error: any) {
    logger.error('Ingestion error', { error: error.message });
    res.status(400).json({ error: 'Failed to ingest metrics', message: error.message });
  }
});

// GET /services/:id/metrics - Get metrics by service, time range, type
router.get('/services/:id/metrics', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { type, range } = req.query;

    const metrics = await metricAggregator.getServiceMetrics(
      id,
      type as string | undefined,
      (range as string) || '1h'
    );

    res.json({ data: metrics, service_id: id });
  } catch (error: any) {
    logger.error('Failed to fetch metrics', { error: error.message });
    res.status(500).json({ error: 'Failed to fetch metrics' });
  }
});

// GET /services/:id/percentiles - Get p50/p95/p99 latency percentiles
router.get('/services/:id/percentiles', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { metric, range } = req.query;

    const percentiles = await metricAggregator.getPercentiles(
      id,
      (metric as string) || 'latency',
      (range as string) || '1h'
    );

    res.json({ data: percentiles, service_id: id });
  } catch (error: any) {
    logger.error('Failed to fetch percentiles', { error: error.message });
    res.status(500).json({ error: 'Failed to fetch percentiles' });
  }
});

// GET /dashboard/stats - Overall dashboard statistics
router.get('/dashboard/stats', async (_req: Request, res: Response) => {
  try {
    const stats = await metricAggregator.getDashboardStats();
    res.json({ data: stats });
  } catch (error: any) {
    logger.error('Failed to fetch dashboard stats', { error: error.message });
    res.status(500).json({ error: 'Failed to fetch dashboard stats' });
  }
});

// GET /dashboard/overview - All services with latest metrics
router.get('/dashboard/overview', async (_req: Request, res: Response) => {
  try {
    const overview = await metricAggregator.getServiceOverview();
    res.json({ data: overview });
  } catch (error: any) {
    logger.error('Failed to fetch dashboard overview', { error: error.message });
    res.status(500).json({ error: 'Failed to fetch dashboard overview' });
  }
});

// GET /collector/stats - Collector statistics
router.get('/collector/stats', (_req: Request, res: Response) => {
  const stats = metricCollector.getStats();
  res.json({ data: stats });
});

export default router;
