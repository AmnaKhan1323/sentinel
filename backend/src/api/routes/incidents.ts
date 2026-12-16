import { Router, Request, Response } from 'express';
import { query } from '../../database/connection';
import { demoStore, isDemoStoreEnabled } from '../../demo/store';
import { logger } from '../../utils/logger';

const router = Router();

// GET / - List incidents with optional filters
router.get('/', async (req: Request, res: Response) => {
  if (isDemoStoreEnabled()) {
    res.json(demoStore.listIncidents(req.query as Record<string, any>));
    return;
  }
  try {
    const { status, severity, limit, offset } = req.query;

    let sql = 'SELECT * FROM incidents WHERE 1=1';
    const params: any[] = [];
    let paramIndex = 1;

    if (status) {
      sql += ` AND status = $${paramIndex}`;
      params.push(status);
      paramIndex++;
    }

    if (severity) {
      sql += ` AND severity = $${paramIndex}`;
      params.push(severity);
      paramIndex++;
    }

    sql += ' ORDER BY started_at DESC';
    sql += ` LIMIT $${paramIndex}`;
    params.push(parseInt(limit as string) || 50);
    paramIndex++;

    sql += ` OFFSET $${paramIndex}`;
    params.push(parseInt(offset as string) || 0);

    const result = await query(sql, params);

    const countResult = await query('SELECT COUNT(*) FROM incidents');

    res.json({
      data: result.rows,
      total: parseInt(countResult.rows[0].count),
    });
  } catch (error: any) {
    logger.error('Failed to fetch incidents', { error: error.message });
    res.status(500).json({ error: 'Failed to fetch incidents' });
  }
});

// GET /:id - Incident detail
router.get('/:id', async (req: Request, res: Response) => {
  if (isDemoStoreEnabled()) {
    const data = demoStore.getIncident(req.params.id);
    if (!data) { res.status(404).json({ error: 'Incident not found' }); return; }
    res.json({ data });
    return;
  }
  try {
    const { id } = req.params;

    const result = await query('SELECT * FROM incidents WHERE id = $1', [id]);

    if (result.rows.length === 0) {
      res.status(404).json({ error: 'Incident not found' });
      return;
    }

    const incident = result.rows[0];

    // Fetch related alerts for the affected services
    let relatedAlerts: any[] = [];
    if (incident.services && incident.services.length > 0) {
      const alertResult = await query(
        `SELECT a.*, s.name AS service_name
         FROM alerts a
         LEFT JOIN services s ON a.service_id = s.id
         WHERE a.service_id = ANY($1::uuid[])
           AND a.created_at >= $2
         ORDER BY a.created_at DESC
         LIMIT 50`,
        [incident.services, incident.started_at]
      );
      relatedAlerts = alertResult.rows;
    }

    res.json({
      data: {
        ...incident,
        related_alerts: relatedAlerts,
      },
    });
  } catch (error: any) {
    logger.error('Failed to fetch incident detail', { error: error.message });
    res.status(500).json({ error: 'Failed to fetch incident detail' });
  }
});

// POST / - Create incident
router.post('/', async (req: Request, res: Response) => {
  try {
    const { title, description, severity, services } = req.body;

    if (!title) {
      res.status(400).json({ error: 'title is required' });
      return;
    }

    if (isDemoStoreEnabled()) {
      res.status(201).json({ data: demoStore.createIncident(req.body) });
      return;
    }

    const result = await query(
      `INSERT INTO incidents (title, description, severity, status, services, started_at)
       VALUES ($1, $2, $3, 'investigating', $4, NOW())
       RETURNING *`,
      [title, description || null, severity || 'warning', JSON.stringify(services || [])]
    );

    res.status(201).json({ data: result.rows[0] });
  } catch (error: any) {
    logger.error('Failed to create incident', { error: error.message });
    res.status(500).json({ error: 'Failed to create incident' });
  }
});

// PUT /:id - Update incident status
router.put('/:id', async (req: Request, res: Response) => {
  if (isDemoStoreEnabled()) {
    const data = demoStore.updateIncident(req.params.id, req.body);
    if (!data) { res.status(404).json({ error: 'Incident not found' }); return; }
    res.json({ data, message: 'Incident updated' });
    return;
  }
  try {
    const { id } = req.params;
    const { title, description, severity, status, services } = req.body;

    const resolvedAt = status === 'resolved' ? 'NOW()' : null;

    const result = await query(
      `UPDATE incidents SET
         title = COALESCE($1, title),
         description = COALESCE($2, description),
         severity = COALESCE($3, severity),
         status = COALESCE($4, status),
         services = COALESCE($5, services),
         resolved_at = ${status === 'resolved' ? 'NOW()' : 'resolved_at'}
       WHERE id = $6
       RETURNING *`,
      [title, description, severity, status, services ? JSON.stringify(services) : null, id]
    );

    if (result.rows.length === 0) {
      res.status(404).json({ error: 'Incident not found' });
      return;
    }

    res.json({ data: result.rows[0], message: 'Incident updated' });
  } catch (error: any) {
    logger.error('Failed to update incident', { error: error.message });
    res.status(500).json({ error: 'Failed to update incident' });
  }
});

// DELETE /:id - Delete incident
router.delete('/:id', async (req: Request, res: Response) => {
  if (isDemoStoreEnabled()) {
    if (!demoStore.deleteIncident(req.params.id)) {
      res.status(404).json({ error: 'Incident not found' });
      return;
    }
    res.json({ message: 'Incident deleted' });
    return;
  }
  try {
    const { id } = req.params;

    const result = await query('DELETE FROM incidents WHERE id = $1 RETURNING id', [id]);

    if (result.rows.length === 0) {
      res.status(404).json({ error: 'Incident not found' });
      return;
    }

    res.json({ message: 'Incident deleted' });
  } catch (error: any) {
    logger.error('Failed to delete incident', { error: error.message });
    res.status(500).json({ error: 'Failed to delete incident' });
  }
});

export default router;
