import { Router, Request, Response } from 'express';
import { query } from '../../database/connection';
import { demoStore, isDemoStoreEnabled } from '../../demo/store';
import { logger } from '../../utils/logger';

const router = Router();

// GET / - List alerts with filters
router.get('/', async (req: Request, res: Response) => {
  if (isDemoStoreEnabled()) {
    res.json(demoStore.listAlerts(req.query as Record<string, any>));
    return;
  }
  try {
    const { severity, acknowledged, service_id, start_date, end_date, limit, offset } = req.query;

    let sql = 'SELECT a.*, s.name AS service_name FROM alerts a LEFT JOIN services s ON a.service_id = s.id WHERE 1=1';
    const params: any[] = [];
    let paramIndex = 1;

    if (severity) {
      sql += ` AND a.severity = $${paramIndex}`;
      params.push(severity);
      paramIndex++;
    }

    if (acknowledged !== undefined) {
      sql += ` AND a.acknowledged = $${paramIndex}`;
      params.push(acknowledged === 'true');
      paramIndex++;
    }

    if (service_id) {
      sql += ` AND a.service_id = $${paramIndex}`;
      params.push(service_id);
      paramIndex++;
    }

    if (start_date) {
      sql += ` AND a.created_at >= $${paramIndex}`;
      params.push(start_date);
      paramIndex++;
    }

    if (end_date) {
      sql += ` AND a.created_at <= $${paramIndex}`;
      params.push(end_date);
      paramIndex++;
    }

    sql += ' ORDER BY a.created_at DESC';
    sql += ` LIMIT $${paramIndex}`;
    params.push(parseInt(limit as string) || 50);
    paramIndex++;

    sql += ` OFFSET $${paramIndex}`;
    params.push(parseInt(offset as string) || 0);

    const result = await query(sql, params);

    // Get total count
    let countSql = 'SELECT COUNT(*) FROM alerts WHERE 1=1';
    const countParams: any[] = [];
    let countIndex = 1;

    if (severity) {
      countSql += ` AND severity = $${countIndex}`;
      countParams.push(severity);
      countIndex++;
    }
    if (acknowledged !== undefined) {
      countSql += ` AND acknowledged = $${countIndex}`;
      countParams.push(acknowledged === 'true');
      countIndex++;
    }
    if (service_id) {
      countSql += ` AND service_id = $${countIndex}`;
      countParams.push(service_id);
      countIndex++;
    }

    const countResult = await query(countSql, countParams);

    res.json({
      data: result.rows,
      total: parseInt(countResult.rows[0].count),
    });
  } catch (error: any) {
    logger.error('Failed to fetch alerts', { error: error.message });
    res.status(500).json({ error: 'Failed to fetch alerts' });
  }
});

// GET /:id - Alert detail
router.get('/:id', async (req: Request, res: Response) => {
  if (isDemoStoreEnabled()) {
    const data = demoStore.getAlert(req.params.id);
    if (!data) { res.status(404).json({ error: 'Alert not found' }); return; }
    res.json({ data });
    return;
  }
  try {
    const { id } = req.params;
    const result = await query(
      `SELECT a.*, s.name AS service_name
       FROM alerts a LEFT JOIN services s ON a.service_id = s.id
       WHERE a.id = $1`,
      [id]
    );

    if (result.rows.length === 0) {
      res.status(404).json({ error: 'Alert not found' });
      return;
    }

    res.json({ data: result.rows[0] });
  } catch (error: any) {
    logger.error('Failed to fetch alert', { error: error.message });
    res.status(500).json({ error: 'Failed to fetch alert' });
  }
});

// PUT /:id/acknowledge - Acknowledge alert
router.put('/:id/acknowledge', async (req: Request, res: Response) => {
  if (isDemoStoreEnabled()) {
    const data = demoStore.acknowledgeAlert(
      req.params.id, req.body?.acknowledged_by || 'system');
    if (!data) { res.status(404).json({ error: 'Alert not found' }); return; }
    res.json({ data, message: 'Alert acknowledged' });
    return;
  }
  try {
    const { id } = req.params;
    const { acknowledged_by } = req.body;

    const result = await query(
      `UPDATE alerts SET acknowledged = TRUE, acknowledged_by = $1
       WHERE id = $2 RETURNING *`,
      [acknowledged_by || 'system', id]
    );

    if (result.rows.length === 0) {
      res.status(404).json({ error: 'Alert not found' });
      return;
    }

    res.json({ data: result.rows[0], message: 'Alert acknowledged' });
  } catch (error: any) {
    logger.error('Failed to acknowledge alert', { error: error.message });
    res.status(500).json({ error: 'Failed to acknowledge alert' });
  }
});

// PUT /:id/resolve - Resolve alert
router.put('/:id/resolve', async (req: Request, res: Response) => {
  if (isDemoStoreEnabled()) {
    const data = demoStore.resolveAlert(req.params.id);
    if (!data) { res.status(404).json({ error: 'Alert not found' }); return; }
    res.json({ data, message: 'Alert resolved' });
    return;
  }
  try {
    const { id } = req.params;

    const result = await query(
      `UPDATE alerts SET resolved_at = NOW(), acknowledged = TRUE
       WHERE id = $1 RETURNING *`,
      [id]
    );

    if (result.rows.length === 0) {
      res.status(404).json({ error: 'Alert not found' });
      return;
    }

    res.json({ data: result.rows[0], message: 'Alert resolved' });
  } catch (error: any) {
    logger.error('Failed to resolve alert', { error: error.message });
    res.status(500).json({ error: 'Failed to resolve alert' });
  }
});

// GET /rules - List alert rules
router.get('/rules/list', async (_req: Request, res: Response) => {
  if (isDemoStoreEnabled()) {
    res.json({ data: demoStore.listAlertRules() });
    return;
  }
  try {
    const result = await query(
      `SELECT r.*, s.name AS service_name
       FROM alert_rules r
       LEFT JOIN services s ON r.service_id = s.id
       ORDER BY r.created_at DESC`
    );
    res.json({ data: result.rows });
  } catch (error: any) {
    logger.error('Failed to fetch alert rules', { error: error.message });
    res.status(500).json({ error: 'Failed to fetch alert rules' });
  }
});

// POST /rules - Create alert rule
router.post('/rules', async (req: Request, res: Response) => {
  try {
    const { service_id, metric_type, condition, threshold, severity, cooldown_minutes } = req.body;

    if (!metric_type || !threshold) {
      res.status(400).json({ error: 'metric_type and threshold are required' });
      return;
    }

    if (isDemoStoreEnabled()) {
      res.status(201).json({ data: demoStore.createAlertRule(req.body) });
      return;
    }

    const result = await query(
      `INSERT INTO alert_rules (service_id, metric_type, condition, threshold, severity, cooldown_minutes)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [
        service_id || null,
        metric_type,
        condition || '>',
        threshold,
        severity || 'warning',
        cooldown_minutes || 5,
      ]
    );

    res.status(201).json({ data: result.rows[0] });
  } catch (error: any) {
    logger.error('Failed to create alert rule', { error: error.message });
    res.status(500).json({ error: 'Failed to create alert rule' });
  }
});

// PUT /rules/:id - Update alert rule
router.put('/rules/:id', async (req: Request, res: Response) => {
  if (isDemoStoreEnabled()) {
    const data = demoStore.updateAlertRule(req.params.id, req.body);
    if (!data) { res.status(404).json({ error: 'Alert rule not found' }); return; }
    res.json({ data });
    return;
  }
  try {
    const { id } = req.params;
    const { metric_type, condition, threshold, severity, cooldown_minutes, enabled } = req.body;

    const result = await query(
      `UPDATE alert_rules SET
         metric_type = COALESCE($1, metric_type),
         condition = COALESCE($2, condition),
         threshold = COALESCE($3, threshold),
         severity = COALESCE($4, severity),
         cooldown_minutes = COALESCE($5, cooldown_minutes),
         enabled = COALESCE($6, enabled)
       WHERE id = $7
       RETURNING *`,
      [metric_type, condition, threshold, severity, cooldown_minutes, enabled, id]
    );

    if (result.rows.length === 0) {
      res.status(404).json({ error: 'Alert rule not found' });
      return;
    }

    res.json({ data: result.rows[0] });
  } catch (error: any) {
    logger.error('Failed to update alert rule', { error: error.message });
    res.status(500).json({ error: 'Failed to update alert rule' });
  }
});

// DELETE /rules/:id - Delete alert rule
router.delete('/rules/:id', async (req: Request, res: Response) => {
  if (isDemoStoreEnabled()) {
    if (!demoStore.deleteAlertRule(req.params.id)) {
      res.status(404).json({ error: 'Alert rule not found' });
      return;
    }
    res.json({ message: 'Alert rule deleted' });
    return;
  }
  try {
    const result = await query(
      'DELETE FROM alert_rules WHERE id = $1 RETURNING id',
      [req.params.id]
    );
    if (result.rows.length === 0) {
      res.status(404).json({ error: 'Alert rule not found' });
      return;
    }
    res.json({ message: 'Alert rule deleted' });
  } catch (error: any) {
    logger.error('Failed to delete alert rule', { error: error.message });
    res.status(500).json({ error: 'Failed to delete alert rule' });
  }
});

export default router;
