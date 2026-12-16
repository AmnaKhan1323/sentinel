-- =============================================
-- Sentinel Infrastructure Monitor
-- Database Schema (TimescaleDB)
-- =============================================

-- Enable TimescaleDB extension when available. Guarded so this schema also
-- applies cleanly on plain Postgres (e.g. Neon free tier), where the
-- timescaledb extension does not exist and metrics stays a regular table.
DO $$
BEGIN
    EXECUTE 'CREATE EXTENSION IF NOT EXISTS timescaledb CASCADE';
EXCEPTION WHEN OTHERS THEN
    RAISE NOTICE 'TimescaleDB unavailable, continuing with plain Postgres: %', SQLERRM;
END $$;
DO $$
BEGIN
    EXECUTE 'CREATE EXTENSION IF NOT EXISTS "pgcrypto"';
EXCEPTION WHEN OTHERS THEN
    RAISE NOTICE 'pgcrypto unavailable (gen_random_uuid is built into PG13+): %', SQLERRM;
END $$;

-- =============================================
-- Services Table
-- =============================================
CREATE TABLE IF NOT EXISTS services (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(255) NOT NULL UNIQUE,
    host VARCHAR(255) NOT NULL,
    port INTEGER NOT NULL,
    status VARCHAR(20) DEFAULT 'unknown' CHECK (status IN ('healthy', 'degraded', 'down', 'unknown')),
    environment VARCHAR(50) DEFAULT 'production',
    region VARCHAR(50) DEFAULT 'us-east-1',
    last_heartbeat TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- =============================================
-- Metrics Table (Hypertable)
-- =============================================
CREATE TABLE IF NOT EXISTS metrics (
    time TIMESTAMPTZ NOT NULL,
    service_id UUID NOT NULL REFERENCES services(id) ON DELETE CASCADE,
    metric_type VARCHAR(50) NOT NULL,
    value DOUBLE PRECISION NOT NULL,
    unit VARCHAR(20),
    tags JSONB DEFAULT '{}'
);

-- Convert to hypertable (TimescaleDB only; skipped on plain Postgres)
DO $$
BEGIN
    PERFORM create_hypertable('metrics', 'time', if_not_exists => TRUE);
EXCEPTION WHEN OTHERS THEN
    RAISE NOTICE 'Skipping hypertable conversion: %', SQLERRM;
END $$;

-- =============================================
-- Health Checks Table
-- =============================================
CREATE TABLE IF NOT EXISTS health_checks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    service_id UUID NOT NULL REFERENCES services(id) ON DELETE CASCADE,
    status VARCHAR(20) NOT NULL CHECK (status IN ('healthy', 'degraded', 'down')),
    response_time_ms DOUBLE PRECISION,
    error_message TEXT,
    checked_at TIMESTAMPTZ DEFAULT NOW()
);

-- =============================================
-- Alerts Table
-- =============================================
CREATE TABLE IF NOT EXISTS alerts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    service_id UUID REFERENCES services(id) ON DELETE CASCADE,
    alert_type VARCHAR(50) NOT NULL,
    severity VARCHAR(20) NOT NULL DEFAULT 'warning' CHECK (severity IN ('critical', 'warning', 'info')),
    message TEXT NOT NULL,
    metric_value DOUBLE PRECISION,
    threshold DOUBLE PRECISION,
    acknowledged BOOLEAN DEFAULT FALSE,
    acknowledged_by VARCHAR(255),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    resolved_at TIMESTAMPTZ
);

-- =============================================
-- Alert Rules Table
-- =============================================
CREATE TABLE IF NOT EXISTS alert_rules (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    service_id UUID REFERENCES services(id) ON DELETE CASCADE,
    metric_type VARCHAR(50) NOT NULL,
    condition VARCHAR(10) NOT NULL DEFAULT '>' CHECK (condition IN ('>', '<', '>=', '<=', '==')),
    threshold DOUBLE PRECISION NOT NULL,
    severity VARCHAR(20) NOT NULL DEFAULT 'warning' CHECK (severity IN ('critical', 'warning', 'info')),
    cooldown_minutes INTEGER DEFAULT 5,
    enabled BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- =============================================
-- Incidents Table
-- =============================================
CREATE TABLE IF NOT EXISTS incidents (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title VARCHAR(500) NOT NULL,
    description TEXT,
    severity VARCHAR(20) NOT NULL DEFAULT 'warning' CHECK (severity IN ('critical', 'warning', 'info')),
    status VARCHAR(20) NOT NULL DEFAULT 'investigating' CHECK (status IN ('investigating', 'identified', 'monitoring', 'resolved')),
    services JSONB DEFAULT '[]',
    started_at TIMESTAMPTZ DEFAULT NOW(),
    resolved_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- =============================================
-- Indexes
-- =============================================
CREATE INDEX IF NOT EXISTS idx_metrics_service_time ON metrics (service_id, time DESC);
CREATE INDEX IF NOT EXISTS idx_metrics_type_time ON metrics (metric_type, time DESC);
CREATE INDEX IF NOT EXISTS idx_metrics_service_type_time ON metrics (service_id, metric_type, time DESC);
CREATE INDEX IF NOT EXISTS idx_health_checks_service ON health_checks (service_id, checked_at DESC);
CREATE INDEX IF NOT EXISTS idx_alerts_service ON alerts (service_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_alerts_severity ON alerts (severity, acknowledged, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_alert_rules_service ON alert_rules (service_id, enabled);
CREATE INDEX IF NOT EXISTS idx_incidents_status ON incidents (status, started_at DESC);

-- =============================================
-- Continuous Aggregates (1-minute rollups)
-- TimescaleDB only: continuous aggregates, refresh policies and retention
-- are skipped on plain Postgres (queries use standard SQL bucketing).
-- =============================================
DO $$
BEGIN
    EXECUTE $timescale$
CREATE MATERIALIZED VIEW IF NOT EXISTS metrics_1min
WITH (timescaledb.continuous) AS
SELECT
    time_bucket('1 minute', time) AS bucket,
    service_id,
    metric_type,
    AVG(value) AS avg_value,
    MIN(value) AS min_value,
    MAX(value) AS max_value,
    COUNT(*) AS sample_count,
    percentile_cont(0.50) WITHIN GROUP (ORDER BY value) AS p50,
    percentile_cont(0.95) WITHIN GROUP (ORDER BY value) AS p95,
    percentile_cont(0.99) WITHIN GROUP (ORDER BY value) AS p99
FROM metrics
GROUP BY bucket, service_id, metric_type
WITH NO DATA;

CREATE MATERIALIZED VIEW IF NOT EXISTS metrics_1hr
WITH (timescaledb.continuous) AS
SELECT
    time_bucket('1 hour', time) AS bucket,
    service_id,
    metric_type,
    AVG(value) AS avg_value,
    MIN(value) AS min_value,
    MAX(value) AS max_value,
    COUNT(*) AS sample_count,
    percentile_cont(0.50) WITHIN GROUP (ORDER BY value) AS p50,
    percentile_cont(0.95) WITHIN GROUP (ORDER BY value) AS p95,
    percentile_cont(0.99) WITHIN GROUP (ORDER BY value) AS p99
FROM metrics
GROUP BY bucket, service_id, metric_type
WITH NO DATA;

SELECT add_continuous_aggregate_policy('metrics_1min',
    start_offset => INTERVAL '3 hours',
    end_offset => INTERVAL '1 minute',
    schedule_interval => INTERVAL '1 minute',
    if_not_exists => TRUE
);

SELECT add_continuous_aggregate_policy('metrics_1hr',
    start_offset => INTERVAL '3 days',
    end_offset => INTERVAL '1 hour',
    schedule_interval => INTERVAL '1 hour',
    if_not_exists => TRUE
);

SELECT add_retention_policy('metrics', INTERVAL '30 days', if_not_exists => TRUE);
    $timescale$;
EXCEPTION WHEN OTHERS THEN
    RAISE NOTICE 'Skipping TimescaleDB continuous aggregates/policies: %', SQLERRM;
END $$;
