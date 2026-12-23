import { Router, Request, Response } from 'express';
import { query } from '../../database/connection';
import { demoStore, isDemoStoreEnabled } from '../../demo/store';
import { logger } from '../../utils/logger';

const router = Router();

// GET / - List all services
router.get('/', async (_req: Request, res: Response) => {
  if (isDemoStoreEnabled()) {
    const data = demoStore.listServices();
    res.json({ data, total: data.length });
    return;
  }
  try {
    const result = await query(
      'SELECT * FROM services ORDER BY name ASC'
    );
    res.json({ data: result.rows, total: result.rows.length });
  } catch (error: any) {
    logger.error('Failed to fetch services', { error: error.message });
    res.status(500).json({ error: 'Failed to fetch services' });
  }
});

// GET /:id - Service detail with recent metrics and health history
router.get('/:id', async (req: Request, res: Response) => {
  if (isDemoStoreEnabled()) {
    const data = demoStore.getServiceDetail(req.params.id);
    if (!data) { res.status(404).json({ error: 'Service not found' }); return; }
    res.json({ data });
    return;
  }
  try {
    const { id } = req.params;

    const serviceResult = await query('SELECT * FROM services WHERE id = $1', [id]);
    if (serviceResult.rows.length === 0) {
      res.status(404).json({ error: 'Service not found' });
      return;
    }

    const service = serviceResult.rows[0];

    // Get recent health checks
    const healthChecks = await query(
      `SELECT * FROM health_checks WHERE service_id = $1 ORDER BY checked_at DESC LIMIT 20`,
      [id]
    );

    // Get recent metrics (last 5 min averages by type)
    const recentMetrics = await query(
      `SELECT
         metric_type,
         AVG(value) AS avg_value,
         MIN(value) AS min_value,
         MAX(value) AS max_value,
         COUNT(*) AS sample_count
       FROM metrics
       WHERE service_id = $1 AND time > NOW() - INTERVAL '5 minutes'
       GROUP BY metric_type`,
      [id]
    );

    // Get active alerts
    const activeAlerts = await query(
      `SELECT * FROM alerts
       WHERE service_id = $1 AND resolved_at IS NULL
       ORDER BY created_at DESC LIMIT 10`,
      [id]
    );

    res.json({
      data: {
        ...service,
        health_checks: healthChecks.rows,
        recent_metrics: recentMetrics.rows,
        active_alerts: activeAlerts.rows,
      },
    });
  } catch (error: any) {
    logger.error('Failed to fetch service detail', { error: error.message });
    res.status(500).json({ error: 'Failed to fetch service detail' });
  }
});

// POST / - Register new service
router.post('/', async (req: Request, res: Response) => {
  try {
    const { name, host, port, environment, region } = req.body;

    if (!name || !host || !port) {
      res.status(400).json({ error: 'name, host, and port are required' });
      return;
    }

    if (isDemoStoreEnabled()) {
      const created = demoStore.createService(req.body);
      if (!created) {
        res.status(409).json({ error: 'Service with this name already exists' });
        return;
      }
      res.status(201).json({ data: created });
      return;
    }

    const result = await query(
      `INSERT INTO services (name, host, port, environment, region)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [name, host, port, environment || 'production', region || 'us-east-1']
    );

    res.status(201).json({ data: result.rows[0] });
  } catch (error: any) {
    if (error.code === '23505') {
      res.status(409).json({ error: 'Service with this name already exists' });
      return;
    }
    logger.error('Failed to create service', { error: error.message });
    res.status(500).json({ error: 'Failed to create service' });
  }
});

// PUT /:id - Update service
router.put('/:id', async (req: Request, res: Response) => {
  if (isDemoStoreEnabled()) {
    const updated = demoStore.updateService(req.params.id, req.body);
    if (!updated) { res.status(404).json({ error: 'Service not found' }); return; }
    res.json({ data: updated });
    return;
  }
  try {
    const { id } = req.params;
    const { name, host, port, environment, region } = req.body;

    const result = await query(
      `UPDATE services SET
         name = COALESCE($1, name),
         host = COALESCE($2, host),
         port = COALESCE($3, port),
         environment = COALESCE($4, environment),
         region = COALESCE($5, region),
         updated_at = NOW()
       WHERE id = $6
       RETURNING *`,
      [name, host, port, environment, region, id]
    );

    if (result.rows.length === 0) {
      res.status(404).json({ error: 'Service not found' });
      return;
    }

    res.json({ data: result.rows[0] });
  } catch (error: any) {
    logger.error('Failed to update service', { error: error.message });
    res.status(500).json({ error: 'Failed to update service' });
  }
});

// DELETE /:id - Delete service
router.delete('/:id', async (req: Request, res: Response) => {
  if (isDemoStoreEnabled()) {
    if (!demoStore.deleteService(req.params.id)) {
      res.status(404).json({ error: 'Service not found' });
      return;
    }
    res.json({ message: 'Service deleted successfully' });
    return;
  }
  try {
    const { id } = req.params;

    const result = await query('DELETE FROM services WHERE id = $1 RETURNING id', [id]);

    if (result.rows.length === 0) {
      res.status(404).json({ error: 'Service not found' });
      return;
    }

    res.json({ message: 'Service deleted successfully' });
  } catch (error: any) {
    logger.error('Failed to delete service', { error: error.message });
    res.status(500).json({ error: 'Failed to delete service' });
  }
});

// GET /:id/health-history - Health check history
router.get('/:id/health-history', async (req: Request, res: Response) => {
  if (isDemoStoreEnabled()) {
    res.json({
      data: demoStore.getHealthHistory(
        req.params.id,
        parseInt(req.query.limit as string) || 50,
        parseInt(req.query.offset as string) || 0
      ),
    });
    return;
  }
  try {
    const { id } = req.params;
    const { limit, offset } = req.query;

    const result = await query(
      `SELECT * FROM health_checks
       WHERE service_id = $1
       ORDER BY checked_at DESC
       LIMIT $2 OFFSET $3`,
      [id, parseInt(limit as string) || 50, parseInt(offset as string) || 0]
    );

    res.json({ data: result.rows });
  } catch (error: any) {
    logger.error('Failed to fetch health history', { error: error.message });
    res.status(500).json({ error: 'Failed to fetch health history' });
  }
});

export default router;
