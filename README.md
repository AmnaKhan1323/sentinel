<![CDATA[<div align="center">

# 🛡️ Sentinel — Distributed Infrastructure Monitor

![Sentinel Banner](https://img.shields.io/badge/Sentinel-Infrastructure%20Monitor-10B981?style=for-the-badge&logo=grafana&logoColor=white)
![Build](https://img.shields.io/badge/Build-Passing-brightgreen?style=for-the-badge)
![Demo](https://img.shields.io/badge/Demo-Simulated%20Telemetry-blue?style=for-the-badge)

**Distributed cloud monitoring platform tracking 26 simulated microservices with real-time health checks, latency percentile dashboards (p50/p95/p99), anomaly detection, and automated alerting. The hosted demo streams simulated telemetry from a built-in simulator; the full Docker stack adds Kafka event streaming, TimescaleDB, and Redis.**

[![Node.js](https://img.shields.io/badge/Node.js-20-339933?style=flat-square&logo=node.js)](https://nodejs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.3-3178C6?style=flat-square&logo=typescript)](https://www.typescriptlang.org/)
[![Next.js](https://img.shields.io/badge/Next.js-14-black?style=flat-square&logo=next.js)](https://nextjs.org/)
[![Kafka](https://img.shields.io/badge/Apache_Kafka-3.6-231F20?style=flat-square&logo=apachekafka)](https://kafka.apache.org/)
[![TimescaleDB](https://img.shields.io/badge/TimescaleDB-2.13-FDB515?style=flat-square&logo=timescale)](https://www.timescale.com/)
[![Redis](https://img.shields.io/badge/Redis-7-DC382D?style=flat-square&logo=redis)](https://redis.io/)
[![Recharts](https://img.shields.io/badge/Recharts-2.10-8884d8?style=flat-square)](https://recharts.org/)
[![Docker](https://img.shields.io/badge/Docker-Compose-2496ED?style=flat-square&logo=docker)](https://docker.com/)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg?style=flat-square)](LICENSE)

[Features](#-features) · [System Design](#-system-design) · [Architecture](#-high-level-architecture-hld) · [Tech Stack](#-tech-stack) · [API Docs](#-api-documentation) · [Getting Started](#-getting-started)

</div>

---

## 🚀 Live Demo

**Live demo: https://sentinel-nine-blue-75.vercel.app** (frontend on Vercel, backend on Render free tier — first load may take up to ~60s while the backend wakes; the UI shows a waking message and retries automatically)

The hosted demo runs the backend with `DEMO_MODE=true`: the built-in
simulator runs in-process and generates live telemetry for all 26 services,
with no Kafka/Redis required. Without a `DATABASE_URL` it serves from an
in-memory store (data resets on restart); with one (e.g. Neon free Postgres)
it seeds and persists to the database — plain Postgres works, TimescaleDB
features are used automatically when available. Note the free-tier backend
sleeps when idle, so the first load may take ~30–60s to wake up.

Deploy config: [`render.yaml`](render.yaml) (backend) + Vercel with root
directory `frontend`. Frontend env: `NEXT_PUBLIC_API_URL` = backend origin
(without `/api`), `NEXT_PUBLIC_WS_URL` = `wss://<backend>/ws`.

### How to use the demo

1. Open https://sentinel-nine-blue-75.vercel.app and wait for the waking
   message to clear if the backend was asleep (up to ~60s, auto-retries).
2. **Dashboard** — live stats, latency percentiles, throughput, alert feed,
   and the 26-service status grid (updates via WebSocket + polling).
3. **Services** — search/filter services; click one for p50/p95/p99 detail.
4. **Alerts** — acknowledge or resolve alerts (mutations persist in the
   demo store until the backend restarts).
5. **Incidents** — create and update incidents.
6. **Settings** — create/delete alert rules.
7. On mobile, use the hamburger menu (top-left) for navigation.

> Honest scope: all 26 services and their metrics are **simulated** by the
> built-in demo simulator — no real infrastructure is monitored. Kafka,
> TimescaleDB, and Redis run only in the full Docker stack (see Getting
> Started); the hosted demo needs none of them.

---

## 📸 Screenshots

Open the [live demo](https://sentinel-nine-blue-75.vercel.app) to see the dashboard, service detail, alerts, and incidents views with live simulated data.

---

## ✨ Features

| Feature | Description |
|---------|-------------|
| 📡 **26 Microservices** | Monitors auth, API gateway, payments, orders, inventory, shipping, analytics, search, and 18 more |
| 📊 **Latency Percentiles** | Real-time p50/p95/p99 tracking with interactive Recharts area charts and gradient fills |
| 🧠 **Anomaly Detection** | Z-score based detection for latency spikes, gradual degradation, and service flatlines |
| 🚨 **Automated Alerting** | Configurable alert rules with severity levels (critical/warning/info) and cooldown periods |
| 💚 **Health Checks** | Periodic HTTP health checks (30s interval) with status tracking (healthy/degraded/down) |
| 📈 **Kafka Ingestion (full stack)** | Batch metric ingestion through Kafka in the Docker deployment; the hosted demo simulates throughput in-process (the ~12.4k req/s figure shown in the UI is simulated, not a measured production benchmark) |
| ⏱️ **Time-Series Storage** | TimescaleDB hypertables with continuous aggregates for 1-min and 1-hour rollups |
| 🔴 **Incident Management** | Create, track, and resolve incidents with affected service mapping |
| 🌙 **Monitoring Dashboard** | Premium dark UI inspired by Datadog and Grafana with real-time WebSocket updates |
| 🎮 **Demo Simulator** | Built-in metric simulator generates realistic patterns for all 26 services |

---

## 🏛️ System Design

### Problem Statement

Cloud-native applications consist of dozens of microservices. When latency spikes or a service goes down, engineers need instant visibility into what's failing, why, and when it started. Sentinel provides real-time monitoring with intelligent anomaly detection that catches issues before they become outages.

### Design Goals

| Goal | Approach |
|------|----------|
| **Throughput** | Kafka decouples ingestion from processing so ingestion can scale horizontally (design target, not a load-tested benchmark) |
| **Low Latency** | WebSocket push (not polling) ensures dashboard updates in real-time |
| **Storage Efficiency** | TimescaleDB continuous aggregates pre-compute rollups, raw data compressed + aged out |
| **Detection Accuracy** | Z-score anomaly detection with rolling statistics, per-service calibration |
| **Operational** | Docker Compose for local dev, seed data for 26 services, built-in simulator |

### Key Design Decisions

| Decision | Rationale |
|----------|-----------|
| **Kafka over RabbitMQ** | Higher throughput for metric streaming, partitioning by service_id enables parallel processing, built-in replay |
| **TimescaleDB over InfluxDB** | Full PostgreSQL compatibility, SQL queries, continuous aggregates, hypertable compression |
| **Z-score Anomaly Detection** | Lightweight, per-metric calibration, no ML training required, handles different service baselines |
| **WebSocket over SSE** | Bi-directional (subscribe to specific services), binary support, lower overhead at scale |
| **Continuous Aggregates** | Pre-computed 1-min and 1-hour rollups — O(1) dashboard queries instead of scanning raw data |
| **Separate Backend/Frontend** | Backend is a pure Node.js service (deployable independently), frontend is Next.js (CDN-deployable) |

---

## 🏗️ High-Level Architecture (HLD)

```
┌─────────────────────────────────────────────────────────────────────────────────────┐
│                              PRESENTATION LAYER                                      │
│                           Next.js 14 Dashboard (Port 3000)                          │
│                                                                                      │
│  ┌─────────────────┐  ┌───────────────────┐  ┌──────────────┐  ┌────────────────┐   │
│  │   Dashboard     │  │   Service Detail   │  │    Alerts    │  │   Incidents    │   │
│  │                 │  │                    │  │              │  │                │   │
│  │ • Stats Bar     │  │ • Latency Chart   │  │ • Alert Feed │  │ • Timeline     │   │
│  │ • Service Grid  │  │ • p50/p95/p99     │  │ • Severity   │  │ • Status       │   │
│  │ • Latency Chart │  │ • Health Timeline │  │ • Ack/Resolve│  │ • Affected Svc │   │
│  │ • Alert Feed    │  │ • Active Alerts   │  │ • Alert Rules│  │                │   │
│  │ • Throughput    │  │ • Request Rate    │  │              │  │                │   │
│  └─────────────────┘  └───────────────────┘  └──────────────┘  └────────────────┘   │
│                                                                                      │
│  Zustand (Real-time State) + React Query (API Cache) + Recharts + Framer Motion     │
└─────────────────────────────┬───────────────────────┬────────────────────────────────┘
                              │ REST API (Axios)       │ WebSocket (Socket.io)
                              │                        │
┌─────────────────────────────▼────────────────────────▼────────────────────────────────┐
│                              APPLICATION LAYER                                        │
│                        Node.js Backend (Port 4000)                                   │
│                                                                                       │
│  ┌─────────────────────────────────────────────────────────────────────────────────┐  │
│  │                            Express REST API                                     │  │
│  │                                                                                 │  │
│  │  /api/metrics/ingest         POST  ← Services push metrics here                │  │
│  │  /api/metrics/services/:id   GET   → Service metrics (time range)               │  │
│  │  /api/metrics/percentiles    GET   → p50/p95/p99 latency                       │  │
│  │  /api/metrics/dashboard      GET   → Dashboard aggregate stats                  │  │
│  │  /api/services               CRUD  → Service registry                           │  │
│  │  /api/alerts                 CRUD  → Alert management + rules                   │  │
│  │  /api/incidents              CRUD  → Incident tracking                          │  │
│  └─────────────────────────────────────────────────────────────────────────────────┘  │
│                                                                                       │
│  ┌──────────────────┐  ┌──────────────────┐  ┌──────────────────────────────────┐    │
│  │ Metric Collector │  │  Health Checker  │  │     WebSocket Server              │    │
│  │                  │  │                  │  │                                   │    │
│  │ • HTTP endpoint  │  │ • 30s interval   │  │ Events pushed to dashboard:      │    │
│  │ • Zod validation │  │ • HTTP checks    │  │ • metric-update                  │    │
│  │ • Batch metrics  │  │ • Status: ✓ ⚠ ✗  │  │ • alert-new                     │    │
│  │ • Flush to Kafka │  │ • Alert on       │  │ • service-status-change          │    │
│  │   every 5s       │  │   status change  │  │ • health-check-result            │    │
│  └────────┬─────────┘  └────────┬─────────┘  └──────────────────────────────────┘    │
│           │                     │                                                     │
└───────────┼─────────────────────┼─────────────────────────────────────────────────────┘
            │                     │
            ▼                     │
┌──────────────────────┐          │
│    Apache Kafka      │          │
│                      │          │
│  Topic: "metrics"    │          │
│  Partitions: by      │          │
│  service_id          │          │
│                      │          │
│  simulated demo         │          │
│  throughput           │          │
└──────────┬───────────┘          │
           │                      │
           ▼                      │
┌────────────────────────────────────────────────────────────────────────────┐
│                          PROCESSING LAYER                                  │
│                                                                            │
│  ┌─────────────────────┐         ┌──────────────────────────────────────┐  │
│  │   Kafka Consumer    │         │      Anomaly Detector               │  │
│  │                     │         │                                      │  │
│  │  • Deserialize msgs │────────►│  • Welford's online algorithm       │  │
│  │  • Batch insert to  │         │  • Rolling mean + std deviation     │  │
│  │    TimescaleDB      │         │  • Z-score per metric per service   │  │
│  │  • Trigger anomaly  │         │  • Threshold: |Z| > 3.0            │  │
│  │    detection        │         │  • Cooldown: 5 min per alert type   │  │
│  └─────────────────────┘         │  • Spike / Degradation / Flatline  │  │
│                                  └──────────────┬───────────────────────┘  │
│                                                  │ Alert                    │
│  ┌─────────────────────┐                        │ Created                  │
│  │  Metric Aggregator  │                        ▼                          │
│  │                     │              ┌──────────────────┐                 │
│  │  • percentile_cont  │              │  Alert Engine    │                 │
│  │    (p50, p95, p99)  │              │                  │                 │
│  │  • Time bucketing   │              │  • Check rules   │                 │
│  │  • Dashboard stats  │              │  • Create alert  │                 │
│  └─────────────────────┘              │  • WebSocket     │                 │
│                                       │    broadcast     │                 │
│                                       └──────────────────┘                 │
└───────────────┬──────────────────────────────────┬─────────────────────────┘
                │                                  │
     ┌──────────▼───────────┐           ┌──────────▼───────────┐
     │    TimescaleDB       │           │       Redis          │
     │  (PostgreSQL ext.)   │           │                      │
     │                      │           │  • Metric cache      │
     │  Hypertable: metrics │           │  • Alert dedup       │
     │  ┌────────────────┐  │           │  • Cooldown timers   │
     │  │ time           │  │           │  • Dashboard cache   │
     │  │ service_id     │  │           │                      │
     │  │ metric_type    │  │           └──────────────────────┘
     │  │ value          │  │
     │  │ unit           │  │
     │  │ tags (JSONB)   │  │
     │  └────────────────┘  │
     │                      │
     │  Continuous Aggs:    │
     │  • metrics_1min      │
     │  • metrics_1hour     │
     │                      │
     │  Compression:        │
     │  • After 7 days      │
     │  • 10x reduction     │
     └──────────────────────┘
```

---

## 🔬 Low-Level Design (LLD)

### Metric Ingestion Pipeline

```
Microservice (e.g., auth-service) sends heartbeat:
POST /api/metrics/ingest
{
  "service_id": "auth-svc",
  "metrics": [
    { "type": "latency", "value": 45.2, "unit": "ms" },
    { "type": "cpu", "value": 67.5, "unit": "percent" },
    { "type": "memory", "value": 512, "unit": "mb" },
    { "type": "error_rate", "value": 0.02, "unit": "percent" },
    { "type": "request_count", "value": 1250, "unit": "count" }
  ]
}
        │
        ▼
┌─────────────────────────┐
│  1. Validate (Zod)      │── Check service exists, validate metric types
│                         │── Reject malformed payloads (400)
└─────────┬───────────────┘
          │
          ▼
┌─────────────────────────┐
│  2. Buffer in Memory    │── MetricCollector batches incoming metrics
│                         │── Flush threshold: 1000 metrics OR 5 seconds
└─────────┬───────────────┘
          │ (on flush)
          ▼
┌─────────────────────────┐
│  3. Kafka Produce       │── Topic: "metrics"
│                         │── Key: service_id (ensures ordering per service)
│                         │── Value: JSON array of metrics with timestamps
│                         │── Compression: snappy
│                         │── Acks: 1 (leader only, speed > durability)
└─────────┬───────────────┘
          │
          ▼
┌─────────────────────────┐
│  4. Kafka Consumer      │── Consumer group: "sentinel-processor"
│                         │── Batch processing: 500 messages at a time
│                         │── Auto-commit: every 5 seconds
└─────────┬───────────────┘
          │
          ├──────────────────────────────────┐
          ▼                                  ▼
┌─────────────────────────┐     ┌────────────────────────────┐
│  5a. Batch INSERT       │     │  5b. Anomaly Detection     │
│  TimescaleDB            │     │                            │
│                         │     │  For each metric:          │
│  INSERT INTO metrics    │     │  • Update rolling stats    │
│  (time, service_id,     │     │    (Welford's algorithm)   │
│   metric_type, value,   │     │  • Compute Z-score         │
│   unit, tags)           │     │  • If |Z| > 3.0:           │
│  VALUES (...)           │     │    → Create alert           │
│                         │     │    → WebSocket broadcast    │
│  batch inserts          │     │    → Check cooldown (5min)  │
└─────────────────────────┘     └────────────────────────────┘
```

### Anomaly Detection Algorithm

```
Welford's Online Algorithm (streaming mean + variance):
═══════════════════════════════════════════════════════

For each new metric value x:
  count += 1
  delta = x - mean
  mean += delta / count
  delta2 = x - mean
  M2 += delta * delta2
  variance = M2 / count
  std_dev = sqrt(variance)

Z-Score Calculation:
  z = (x - mean) / std_dev

Detection Rules:
  ┌─────────────────────┬──────────────┬────────────────────────────────┐
  │ Anomaly Type        │ Condition    │ Example                        │
  ├─────────────────────┼──────────────┼────────────────────────────────┤
  │ Spike               │ Z > +3.0     │ Latency jump: 45ms → 890ms   │
  │ Gradual Degradation │ Z > +2.0     │ CPU: 40% → 42% → 45% → 78%  │
  │                     │ (3 consec.)  │                                │
  │ Flatline            │ std_dev ≈ 0  │ CPU stuck at 0% (service dead)│
  │                     │ for 5 min    │                                │
  └─────────────────────┴──────────────┴────────────────────────────────┘

Alert Cooldown:
  After firing an alert for service X metric Y:
  → Suppress duplicate alerts for 5 minutes
  → Prevents alert storm during sustained incidents
```

### Health Check Flow

```
Every 30 seconds:
┌──────────────────────┐
│  Health Check        │
│  Scheduler           │
│  (node-cron)         │
└──────────┬───────────┘
           │
           │  For each of 26 services:
           ▼
┌──────────────────────────────────────────────────────────────┐
│  HTTP GET http://{host}:{port}/health                        │
│                                                              │
│  ┌────────────────┐  ┌────────────────┐  ┌───────────────┐  │
│  │  Response OK   │  │  Slow Response │  │  No Response  │  │
│  │  (< 2000ms)    │  │  (> 2000ms)    │  │  (timeout)    │  │
│  │                │  │                │  │               │  │
│  │  Status:       │  │  Status:       │  │  Status:      │  │
│  │  ✅ HEALTHY    │  │  ⚠️ DEGRADED   │  │  ❌ DOWN      │  │
│  └────────┬───────┘  └────────┬───────┘  └───────┬───────┘  │
│           │                   │                   │          │
│           └───────────────────┼───────────────────┘          │
│                               │                              │
│                    ┌──────────▼──────────┐                   │
│                    │  Compare with       │                   │
│                    │  previous status    │                   │
│                    └──────────┬──────────┘                   │
│                               │                              │
│                    ┌──────────▼──────────┐                   │
│                    │  Status changed?    │                   │
│                    └──────────┬──────────┘                   │
│                      Yes     │     No                        │
│                    ┌─────────┴────────┐                      │
│                    ▼                  ▼                       │
│           ┌──────────────┐  ┌──────────────┐                │
│           │ Create Alert │  │  Log result  │                │
│           │ + WebSocket  │  │  + Store in  │                │
│           │   broadcast  │  │  health_checks│                │
│           └──────────────┘  └──────────────┘                │
└──────────────────────────────────────────────────────────────┘
```

### Database Schema (TimescaleDB)

```
┌─────────────────────────────┐
│         services            │
├─────────────────────────────┤
│ id          UUID       PK   │──┐
│ name        VARCHAR(100)    │  │
│ host        VARCHAR(255)    │  │      ┌──────────────────────────────┐
│ port        INT             │  │      │     metrics (HYPERTABLE)     │
│ status      ENUM            │  │      ├──────────────────────────────┤
│ environment VARCHAR(50)     │  ├─────►│ time        TIMESTAMPTZ      │
│ region      VARCHAR(50)     │  │      │ service_id  UUID        FK   │
│ last_heartbeat TIMESTAMPTZ  │  │      │ metric_type VARCHAR(50)      │
│ created_at  TIMESTAMPTZ     │  │      │ value       DOUBLE PRECISION │
└─────────────────────────────┘  │      │ unit        VARCHAR(20)      │
                                 │      │ tags        JSONB            │
  Status ENUM:                   │      └──────────────────────────────┘
  healthy | degraded | down      │        Chunk interval: 1 day
                                 │        Compression: after 7 days
                                 │
                                 │      ┌──────────────────────────────┐
                                 │      │       health_checks         │
                                 │      ├──────────────────────────────┤
                                 ├─────►│ id          UUID        PK   │
                                 │      │ service_id  UUID        FK   │
                                 │      │ status      ENUM             │
                                 │      │ response_time_ms INT         │
                                 │      │ error_message TEXT           │
                                 │      │ checked_at  TIMESTAMPTZ     │
                                 │      └──────────────────────────────┘
                                 │
                                 │      ┌──────────────────────────────┐
                                 │      │          alerts             │
                                 │      ├──────────────────────────────┤
                                 ├─────►│ id          UUID        PK   │
                                 │      │ service_id  UUID        FK   │
                                 │      │ alert_type  VARCHAR(50)      │
                                 │      │ severity    ENUM             │
                                 │      │ message     TEXT             │
                                 │      │ metric_value DOUBLE          │
                                 │      │ threshold   DOUBLE           │
                                 │      │ acknowledged BOOLEAN         │
                                 │      │ created_at  TIMESTAMPTZ     │
                                 │      │ resolved_at TIMESTAMPTZ     │
                                 │      └──────────────────────────────┘
                                 │
                                 │      ┌──────────────────────────────┐
                                 │      │       alert_rules           │
                                 │      ├──────────────────────────────┤
                                 └─────►│ id          UUID        PK   │
                                        │ service_id  UUID        FK   │
                                        │ metric_type VARCHAR(50)      │
                                        │ condition   VARCHAR(10)      │
                                        │ threshold   DOUBLE           │
                                        │ severity    ENUM             │
                                        │ cooldown_min INT             │
                                        │ enabled     BOOLEAN          │
                                        └──────────────────────────────┘

  Severity ENUM: critical | warning | info

  ┌──────────────────────────────┐
  │        incidents             │
  ├──────────────────────────────┤
  │ id          UUID        PK   │
  │ title       VARCHAR(200)     │
  │ description TEXT             │
  │ severity    ENUM             │
  │ status      ENUM             │     Status: investigating | identified
  │ services    JSONB            │              | monitoring | resolved
  │ started_at  TIMESTAMPTZ     │
  │ resolved_at TIMESTAMPTZ     │
  └──────────────────────────────┘

Continuous Aggregates:
──────────────────────
  metrics_1min  → AVG, MAX, MIN per service per metric (1 min buckets)
  metrics_1hour → AVG, MAX, MIN per service per metric (1 hr buckets)

Indexes:
  idx_metrics_service_time   ON metrics (service_id, time DESC)
  idx_health_service_time    ON health_checks (service_id, checked_at DESC)
  idx_alerts_service_sev     ON alerts (service_id, severity, created_at DESC)
```

---

## 🛠️ Tech Stack

### Backend (Node.js)

| Component | Technology | Why |
|-----------|-----------|-----|
| **Runtime** | Node.js 20 (TypeScript) | Event-driven, high-throughput I/O for metric ingestion |
| **API Framework** | Express 4.18 | Lightweight, middleware ecosystem, battle-tested |
| **Streaming** | Apache Kafka (KafkaJS) | Partitioning by service_id, replay capability (full Docker stack; not used in hosted demo) |
| **Time-Series DB** | TimescaleDB 2.13 | PostgreSQL extension, hypertables, continuous aggregates, compression |
| **Cache** | Redis 7 (ioredis) | Metric caching, alert deduplication, cooldown timers |
| **WebSocket** | ws (native) | Low-overhead, binary frames, real-time dashboard push |
| **Scheduling** | node-cron | Health check scheduling every 30 seconds |
| **Logging** | Winston | Structured JSON logs, file + console transports, log levels |
| **Validation** | Zod | Runtime metric payload validation, TypeScript inference |

### Frontend (Next.js)

| Component | Technology | Why |
|-----------|-----------|-----|
| **Framework** | Next.js 14 (App Router) | Server components, streaming, optimized builds |
| **Language** | TypeScript 5.3 | End-to-end type safety with backend models |
| **Styling** | Tailwind CSS 3.4 | Monitoring-specific color system (green/yellow/red) |
| **Charts** | Recharts 2.10 | Composable React charting for latency/throughput visualizations |
| **State (Client)** | Zustand | Real-time metric state with WebSocket updates |
| **State (Server)** | @tanstack/react-query | Auto-refresh (5s stats, 10s metrics), background refetching |
| **Animations** | Framer Motion | Status transitions, chart animations, micro-interactions |
| **Icons** | Lucide React | Monitoring-appropriate iconography |

### Infrastructure

| Component | Technology | Purpose |
|-----------|-----------|---------|
| **Orchestration** | Docker Compose | Zookeeper + Kafka + TimescaleDB + Redis + Backend + Frontend |
| **Monitoring** | Winston + custom metrics | Internal observability |
| **CI/CD** | GitHub Actions | Automated testing and deployment |

---

## 📊 Performance Notes

These are design parameters of the code, **not measured production
benchmarks**. The throughput figures displayed in the hosted demo are
generated by the simulator.

| Parameter | Value |
|--------|-------|
| Simulated services | **26** |
| Simulator tick (demo mode) | **every 2s** |
| Health check interval (full stack) | **30 seconds** |
| Anomaly detection | Z-score, threshold |Z| > 3.0 |
| Dashboard updates | WebSocket push + polling fallback |
| Alert cooldown | **5 minutes** |
| Hosted demo cold start | **~30-60s** (free-tier backend sleeps when idle) |

---

## 📡 API Documentation

### Metrics

| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/api/metrics/ingest` | Ingest metrics batch from services |
| `GET` | `/api/metrics/services/:id/metrics` | Get metrics by service + time range |
| `GET` | `/api/metrics/services/:id/percentiles` | Get p50/p95/p99 latency |
| `GET` | `/api/metrics/dashboard/stats` | Dashboard aggregate statistics |
| `GET` | `/api/metrics/dashboard/overview` | All services with latest metrics |

### Services

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/api/services` | List all 26 services with status |
| `GET` | `/api/services/:id` | Service detail + recent metrics |
| `POST` | `/api/services` | Register a new service |
| `PUT` | `/api/services/:id` | Update service config |
| `DELETE` | `/api/services/:id` | Deregister service |

### Alerts

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/api/alerts` | List alerts (filter: severity, service, date) |
| `PUT` | `/api/alerts/:id/acknowledge` | Acknowledge an alert |
| `PUT` | `/api/alerts/:id/resolve` | Resolve an alert |
| `GET` | `/api/alerts/rules` | List alert rules |
| `POST` | `/api/alerts/rules` | Create new alert rule |

### WebSocket Events

| Event | Direction | Payload | Description |
|-------|-----------|---------|-------------|
| `metric-update` | Server → Client | `{serviceId, metrics[]}` | Real-time metric data |
| `alert-new` | Server → Client | `{alert}` | New alert notification |
| `service-status-change` | Server → Client | `{serviceId, old, new}` | Status transition |
| `health-check-result` | Server → Client | `{serviceId, status, ms}` | Health check completed |
| `subscribe` | Client → Server | `{serviceId}` | Subscribe to specific service |

---

## 🎮 26 Monitored Microservices

```
┌──────────────────┬──────────────────┬──────────────────┬──────────────────┐
│  🔐 auth-service │  🌐 api-gateway  │  👤 user-service │  💳 payment-svc  │
│  :3001           │  :3000           │  :3002           │  :3003           │
├──────────────────┼──────────────────┼──────────────────┼──────────────────┤
│  🔔 notif-svc    │  📦 order-service│  📋 inventory    │  🚚 shipping-svc │
│  :3004           │  :3005           │  :3006           │  :3007           │
├──────────────────┼──────────────────┼──────────────────┼──────────────────┤
│  📊 analytics    │  🔍 search-svc   │  📧 email-svc    │  📁 file-storage │
│  :3008           │  :3009           │  :3010           │  :3011           │
├──────────────────┼──────────────────┼──────────────────┼──────────────────┤
│  💬 chat-service │  📰 feed-service │  ⭐ review-svc   │  🎫 ticket-svc   │
│  :3012           │  :3013           │  :3014           │  :3015           │
├──────────────────┼──────────────────┼──────────────────┼──────────────────┤
│  📅 scheduler    │  ⚙️ config-svc   │  📝 audit-log    │  🔄 sync-service │
│  :3016           │  :3017           │  :3018           │  :3019           │
├──────────────────┼──────────────────┼──────────────────┼──────────────────┤
│  📈 metrics-agg  │  🗄️ cache-svc    │  🧪 ab-testing   │  📱 mobile-bff   │
│  :3020           │  :3021           │  :3022           │  :3023           │
├──────────────────┼──────────────────┼──────────────────┼──────────────────┤
│  🌍 cdn-service  │  🔧 admin-svc    │                  │                  │
│  :3024           │  :3025           │                  │                  │
└──────────────────┴──────────────────┴──────────────────┴──────────────────┘
```

---

## 🚀 Getting Started

### Prerequisites

- Node.js 20+ · Docker & Docker Compose

### Quick Start

```bash
# 1. Clone
git clone https://github.com/AmnaKhan1323/sentinel.git && cd sentinel

# 2. Environment
cp .env.example .env
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env

# 3. Start infrastructure
docker-compose up -d    # Kafka + TimescaleDB + Redis

# 4. Backend
cd backend && npm install
npm run db:seed          # Seed 26 microservices
npm run dev              # Start on :4000

# 5. Frontend (new terminal)
cd frontend && npm install
npm run dev              # Dashboard on :3000

# 6. Start simulator (new terminal)
cd backend
npm run simulate         # Generate realistic demo metrics

# 7. Open http://localhost:3000
```

### Docker (Full Stack)
```bash
docker-compose --profile full up --build
```

---

## 📁 Project Structure

```
sentinel/
├── docker-compose.yml                  # Zookeeper + Kafka + TimescaleDB + Redis
├── .env.example
│
├── backend/                            # Node.js TypeScript Backend
│   ├── src/
│   │   ├── index.ts                    # Express + WebSocket + Kafka + Health Checker
│   │   ├── config.ts                   # Environment-based configuration
│   │   ├── database/
│   │   │   ├── connection.ts           # TimescaleDB pool + hypertable init
│   │   │   ├── schema.sql             # Full DDL + indexes + continuous aggregates
│   │   │   └── seed.ts                # 26 microservice seed data
│   │   ├── ingestion/
│   │   │   ├── collector.ts           # HTTP metric ingestion + batching
│   │   │   └── kafka-producer.ts      # KafkaJS producer (partitioned by service)
│   │   ├── processing/
│   │   │   ├── kafka-consumer.ts      # KafkaJS consumer → TimescaleDB insert
│   │   │   ├── anomaly-detector.ts    # Z-score anomaly detection (Welford's)
│   │   │   └── aggregator.ts          # Percentile computation (p50/p95/p99)
│   │   ├── health/
│   │   │   └── checker.ts            # 30s HTTP health checks for all services
│   │   ├── api/
│   │   │   ├── routes/metrics.ts      # Metric query endpoints
│   │   │   ├── routes/services.ts     # Service CRUD
│   │   │   ├── routes/alerts.ts       # Alert management + rules
│   │   │   ├── routes/incidents.ts    # Incident CRUD
│   │   │   ├── websocket.ts           # Real-time event broadcasting
│   │   │   └── middleware.ts          # Logging, rate limiting, error handling
│   │   ├── simulator/
│   │   │   └── index.ts              # Realistic metric generator for demos
│   │   └── utils/
│   │       ├── logger.ts             # Winston structured logging
│   │       └── helpers.ts            # Percentile calc, formatters
│   └── tests/                         # Jest test suite
│
└── frontend/                           # Next.js 14 Monitoring Dashboard
    ├── app/
    │   ├── page.tsx                    # Dashboard (stats + grid + charts)
    │   ├── services/page.tsx          # Services table
    │   ├── services/[id]/page.tsx     # Service detail (percentiles + charts)
    │   ├── alerts/page.tsx            # Alert management
    │   ├── incidents/page.tsx         # Incident tracking
    │   └── settings/page.tsx          # Alert rules configuration
    ├── components/
    │   ├── dashboard/                 # StatsBar, ServiceGrid, LatencyChart, etc.
    │   ├── services/                  # ServiceCard, PercentileGauge, HealthTimeline
    │   ├── alerts/                    # AlertCard, AlertRuleForm
    │   ├── layout/                    # Sidebar, Header
    │   └── ui/                        # StatusDot, Badge, Card, Button, Spinner
    ├── hooks/                         # useSocket, useMetrics
    ├── store/                         # Zustand (real-time dashboard state)
    ├── lib/                           # API client, Socket.io, utils
    └── types/                         # TypeScript interfaces
```

---

## 📄 License

MIT License — see [LICENSE](LICENSE) for details.

---

<div align="center">

### 👩‍💻 Built by [Amna Khan](https://github.com/AmnaKhan1323)

Full Stack Engineer · [LinkedIn](https://www.linkedin.com/in/amna-khan-38843b204) · [GitHub](https://github.com/AmnaKhan1323)

</div>
