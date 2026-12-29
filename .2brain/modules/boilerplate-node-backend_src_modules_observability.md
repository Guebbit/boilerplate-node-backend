---
tags:
  - 2brain
  - 2brain/module
  - project/boilerplate-node-backend
type: module
module: src/modules/observability/
files: 29
updated: 2026-12-29T06:51:47.851762+00:00
---

# src/modules/observability/

## Purpose

The `observability` module is the operator-facing view of the running service. It provides authenticated health and readiness, a metrics overview, a live Server-Sent Events (SSE) stream, a Prometheus scrape endpoint, and an incident audit trail. It also owns the Prometheus alert rules, the `dependency_up` gauge and the contracts for these routes. It is the only platform-scope module in the boilerplate: its single permission, `read:ObservabilitySnapshot`, covers the whole installation rather than one tenant.

## Key parts

- **Wiring and public surface**
  - `module.ts` is the manifest entry. It wires routes, config and locales, and collects the "figures" other modules contribute to the overview.
  - `routes.ts` is the route table, mounted at `/observability`. Guards are chosen per route.
  - `worker-routes.ts` is a router for the worker process that serves only the scrape endpoint. Some alert counters are updated only in the worker.
  - `index.ts` is the barrel and the only surface siblings may import from.
  - `config.ts` holds the scrape credential and the Loki/Faro sink settings.
- **Controllers (`controllers/`)**
  - One controller per endpoint: `health`, `metrics` (Prometheus scrape), `metrics/overview`, `events` (SSE) and `audit`.
  - Controllers shape the HTTP response and delegate the work to services.
- **Services (`services/`)**
  - `services/index.ts` gathers them into one `observabilityService` object.
  - `health.ts` builds the health payload from `dependency-health.ts` (in-memory readiness of database, cache and queue), `job-health.ts` (last outcome per crontab job, read from `leases` documents) and `parked-jobs.ts` (dead-letter depth per queue, read from the broker).
  - `stream.ts` runs the SSE stream.
  - `process-snapshot.ts` gives consistent memory and uptime numbers.
  - `figures.ts` is the registry of totals other modules contribute.
- **Metrics**
  - `metrics.ts` defines the `dependency_up` gauge, which feeds the `DependencyUnavailable` alert.
  - `http-readback.ts` turns the shared HTTP Prometheus metrics into totals and approximate p50/p95 latency.
  - The overview controller looks up domain counters by metric name, so it doesn't import the domains it reports on.
- **Security**
  - `metrics-scraper.ts` guards the scrape endpoint with a static bearer credential, because Prometheus can't hold a session. It is deliberately kept off the barrel.
  - `audit.ts` registers the module's audit action (a wrong-token scrape) by augmenting infrastructure's `AuditActionMap`.
  - `authorization.yaml` and `authorization-roles.yaml` declare the permission and which roles get it.
- **Contracts and alerting (YAML)**
  - `openapi.yaml` and `asyncapi.yaml` are the HTTP and SSE contracts. The AsyncAPI file is also a slice that a bundler merges into the root contracts.
  - `alerts.yaml` and `alerts.test.yaml` hold the alert rules and their promtool-style tests.
  - `npm run regenerate` joins the authorization, alert-rule and alert-test files into generated root files.
- **Tests**
  - `tests/unit/metrics-overview.support.ts` has shared helpers for the metrics-overview unit suite.

## How it connects

- **`src/modules/audit-logs/`**: `get-observability-audit.ts` reads incident events (security refusals, failed sign-ins, worker failures) with pseudonymised addresses. This is the one read beyond the module's own process snapshot, and the reason for the dependency. It exposes incidents only, not tenant customer activity.
- **`src/infrastructure/` (including `observability/`, `http/`, `adapters/`, `config/` and `persistence/`)**: The module reads the shared prom-client registry and the HTTP metrics from `infrastructure/observability`. It uses `@infrastructure/http` for responses. The queue adapter backs the parked-jobs reads, and the database backs the job-health reads. `audit.ts` extends an infrastructure type. This module's config follows the infrastructure config layer.
- **`src/kernel/`**: The `AppModule` manifest contract, including `figures`, comes from the kernel. This is inferred from the `module.ts` and `figures.ts` descriptions.
- **`shared/`, `scripts/contracts/`, `scripts/docs/` and the repo root**: The OpenAPI file references shared pieces in `shared/contracts/openapi.root.yaml`. Generated outputs go to `shared/rules/authorization-roles.generated.yaml` and `docker/observability/prometheus.alert-rules.yaml`. The AsyncAPI file is linted with `npm run lint:asyncapi:modules` and bundled into the root contracts. The root `package.json` scripts drive all of this.

## Where to start

- `module.ts`: the manifest shows the module's endpoints and how its parts are wired together.
- `routes.ts`: shows which guard protects each endpoint and which controller serves it. From there, follow a controller into `services/`.

## Connected modules
```mermaid
flowchart LR
    m_src_modules_observability["src/modules/observability/"]
    m_scripts_contracts["scripts/contracts/<br/>49 files"]
    m_scripts_docs["scripts/docs/<br/>20 files"]
    m_shared["shared/<br/>35 files"]
    m_src_infrastructure["src/infrastructure/<br/>37 files"]
    m_src_infrastructure_adapters["src/infrastructure/adapters/<br/>36 files"]
    m_src_infrastructure_config["src/infrastructure/config/<br/>20 files"]
    m_src_infrastructure_http["src/infrastructure/http/<br/>33 files"]
    m_src_infrastructure_observability["src/infrastructure/observability/<br/>20 files"]
    m_src_infrastructure_persistence["src/infrastructure/persistence/<br/>20 files"]
    m_src_kernel["src/kernel/<br/>15 files"]
    m_src_modules_audit_logs["src/modules/audit-logs/<br/>17 files"]
    m_src_modules_observability --- m_scripts_contracts
    m_src_modules_observability --- m_scripts_docs
    m_src_modules_observability --- m_shared
    m_src_modules_observability --- m_src_infrastructure
    m_src_modules_observability --- m_src_infrastructure_adapters
    m_src_modules_observability --- m_src_infrastructure_config
    m_src_modules_observability --- m_src_infrastructure_http
    m_src_modules_observability --- m_src_infrastructure_observability
    m_src_modules_observability --- m_src_infrastructure_persistence
    m_src_modules_observability --- m_src_kernel
    m_src_modules_observability --- m_src_modules_audit_logs
    style m_src_modules_observability stroke-width:3px
```

[[boilerplate-node-backend_ROOT|/ (repository root)]] · [[boilerplate-node-backend_scripts_contracts|scripts/contracts/]] · [[boilerplate-node-backend_scripts_docs|scripts/docs/]] · [[boilerplate-node-backend_shared|shared/]] · [[boilerplate-node-backend_src_infrastructure|src/infrastructure/]] · [[boilerplate-node-backend_src_infrastructure_adapters|src/infrastructure/adapters/]] · [[boilerplate-node-backend_src_infrastructure_config|src/infrastructure/config/]] · [[boilerplate-node-backend_src_infrastructure_http|src/infrastructure/http/]] · [[boilerplate-node-backend_src_infrastructure_observability|src/infrastructure/observability/]] · [[boilerplate-node-backend_src_infrastructure_persistence|src/infrastructure/persistence/]] · [[boilerplate-node-backend_src_kernel|src/kernel/]] · [[boilerplate-node-backend_src_modules_audit-logs|src/modules/audit-logs/]]

## Files
- `src/modules/observability/alerts.test.yaml` — Promtool-style unit tests for the alert rules in `src/modules/observability/alerts.yaml`. The file holds test cases only. Per its header comment, `npm run regenerate` joins it into a generated Prometheus alert-rules test file. The `rule_files` setting and the interval belong to that generated root file.
- `src/modules/observability/alerts.yaml` — Defines the observability module's Prometheus alert rules. `npm run regenerate` joins this file with other modules' alert groups into `docker/observability/prometheus.alert-rules.yaml`. The file holds rules only. The root file owns the header and any other groups.
- `src/modules/observability/asyncapi.yaml` — The observability module's AsyncAPI 3.0.0 contract for the Server-Sent Events (SSE) stream served at `/observability/events`. It is a complete, standalone document, so it can be linted on its own (`npm run lint:asyncapi:modules`). It is also a "slice": a bundler merges its server, channels, operations and components into the contracts at the repo root. The module owns these channels because it owns the route.
- `src/modules/observability/audit.ts` — Declares the audit action strings emitted by the observability module and registers them with the infrastructure layer. It does this by augmenting infrastructure's `AuditActionMap` type rather than editing infrastructure directly. The only action covers an attack on the scrape credential: a `/observability/metrics` scrape with the wrong bearer token.
- `src/modules/observability/authorization-roles.yaml` — Declares which permissions the observability module grants to each role and audience. Its contents are merged into `shared/rules/authorization-roles.generated.yaml` when `npm run regenerate` runs. The file header points to `docs/understand/authorization-model.md` for background.
- `src/modules/observability/authorization.yaml` — Declares the authorization rules and rule sets for the `observability` module. It defines a single permission, reading an `ObservabilitySnapshot`, at platform scope. Health, metrics and the operational audit concern the whole installation rather than one tenant's content. The file's comments call this the only platform-scope module in the boilerplate, which makes the platform-scope invariant testable in the boilerplate itself.
- `src/modules/observability/config.ts` — Declares the configuration for the `observability` module: the credential used to scrape the metrics endpoint, and the settings for which telemetry sinks (Loki, Faro) are wired.
- `src/modules/observability/controllers/get-observability-audit.ts` — Controller for `GET /observability/audit`. It returns a filtered, paged list of the platform's incident events: security refusals, failed sign-ins and worker failures. Addresses in the results are pseudonymised. It is the one place the observability module reads beyond its own process snapshot, which is why the module depends on `audit-logs`. It only exposes incidents, never what a tenant's customers did. That is the admin's `GET /audit`.
- `src/modules/observability/controllers/get-observability-events.ts` — Express controller for `GET /observability/events`. It opens the Server-Sent Events stream for observability metrics and wires the stream's periodic permission recheck to the same cookie-based authorization that admitted the request. The stream itself lives in the observability service.
- `src/modules/observability/controllers/get-observability-health.ts` — Express controller for `GET /observability/health`, the detailed, authenticated readiness view (backing services, telemetry wiring, process resources, per-job outcomes). It does not build the payload itself; it calls the observability service and shapes the HTTP response.
- `src/modules/observability/controllers/get-observability-metrics-overview.ts` — Express controller for `GET /observability/metrics/overview`. It gathers HTTP, auth, database and process metrics from the shared prom-client registry and returns them as one `ObservabilityMetricsSummary`. Domain counters are looked up by metric name instead of being imported. This keeps the observability module independent of the domains it reports on, so deleting one of those domains doesn't break compilation here.
- `src/modules/observability/controllers/get-observability-metrics.ts` — Express controller for `GET /observability/metrics`, the Prometheus scrape endpoint. It replies with the metrics exposition text. If collection fails, it replies with a 500 in the same content type. Prometheus marks a scrape as failed (`up` = 0) from a non-200 status alone and never reads the body. The shared content type keeps the response consistent with the contract.
- `src/modules/observability/http-readback.ts` — Converts the shared HTTP Prometheus metrics (request counter, error counter, duration histogram from `infrastructure/observability/metrics-http`) into the numbers published by `GET /observability/metrics/overview` and the SSE stream. It produces overall totals, summed across all method/route series, and approximate p50/p95 latency in milliseconds.
- `src/modules/observability/index.ts` — Public barrel for the observability module. It is the only surface a sibling module may import from this module. It publishes the module's readiness and telemetry services, so a future caller would import from this barrel and not from a deep path inside the module.
- `src/modules/observability/metrics-scraper.ts` — Express middleware that guards the Prometheus scrape endpoint (`GET /observability/metrics`) with a static bearer credential. Prometheus cannot hold a session, so the bearer token the other observability routes check (`read:ObservabilitySnapshot`) isn't usable there. It lives beside the route it guards (it is an auth guard, not rate limiting) and is deliberately kept off the module's barrel, since it is wiring rather than published language.
- `src/modules/observability/metrics.ts` — Defines the `dependency_up` Prometheus gauge, which reports whether each backing service (`database`, `cache`, `queue`) is serving. It exists to feed the `DependencyUnavailable` alert. When Mongo is down, the job and outbox gauges stop reporting, so rules that read them go blind. Nothing else signals that a dependency died.
- `src/modules/observability/module.ts` — Manifest entry for the `observability` module, the operator-facing view of the running service. It covers health, a metrics overview, the live SSE stream, the Prometheus scrape endpoint, and the audit trail. It wires together the module's routes, config and locales. It also collects the totals other modules contribute to the overview.
- `src/modules/observability/openapi.yaml` — OpenAPI 3.1.0 contract (`observability — module contract`, version `0.1.0`) for the observability module's HTTP surface. It declares the module's operations under a single `Observability` tag (`x-family: Core`) and the schemas that only this module's paths use. Shared pieces (error responses, pagination parameters, the `Problem` schema, `CacheControlNoStore` header) are referenced from `shared/contracts/openapi.root.yaml`.
- `src/modules/observability/routes.ts` — Route table for the operator dashboard's observability endpoints, exported as an Express `router` (mounted at `/observability`). Guards are chosen per route rather than shared: `/events` and `/metrics` are called by clients that can't carry the ordinary admin JWT (a browser `EventSource` and a Prometheus scraper), while the other three routes use the standard admin auth chain.
- `src/modules/observability/services/dependency-health.ts` — Reports the current readiness of every backing service (database, cache, queue) in one shared vocabulary. It backs `GET /observability/health` and is deliberately separate from liveness (`GET /livez`), so a degraded dependency never triggers a container restart. It does no I/O: each dependency already tracks its own state, so this only reads memory.
- `src/modules/observability/services/figures.ts` — Holds the module-level registry of "figures" (named totals that other modules contribute to the metrics overview via `AppModule.figures`) and reads them on demand. The file names no figure itself and imports no sibling module.
- `src/modules/observability/services/health.ts` — Builds the payload for `GET /observability/health`: dependency state, telemetry sink configuration, process and system resources, and each job's last outcome. It lives with the observability services so the payload shape stays next to the readers it assembles, not in the controller that serves it.
- `src/modules/observability/services/index.ts` — Barrel file for the observability module's services. It gathers the service functions into a single `observabilityService` object, so the rest of the codebase has one entry point for the module's payloads and probes.
- `src/modules/observability/services/job-health.ts` — Provides the job half of `GET /observability/health`: the last observed outcome of every crontab job. It reads this straight from each job's `leases` document with one database query. The process keeps no in-memory record of when a job last finished or whether it succeeded, so this file can't avoid I/O. In that respect it differs from `dependency-health.ts`.
- `src/modules/observability/services/parked-jobs.ts` — Provides the queue half of `GET /observability/health`: each worker queue's current dead-letter ("parked") depth, read live from the broker. Unlike the dependency-health service, it does I/O, because a queue's parked count isn't held in this process's memory. It is a thin wrapper over the queue adapter.
- `src/modules/observability/services/process-snapshot.ts` — Provides a single function that reads process memory and uptime together, so the SSE stream and two REST endpoints publish consistent numbers instead of each calling `process.memoryUsage()`/`process.uptime()` separately. All units are bytes (memory) and whole seconds (uptime).
- `src/modules/observability/services/stream.ts` — Streams live process/runtime metrics to dashboards over Server-Sent Events (SSE). SSE was chosen over WebSockets because the data flows one way (server to dashboard), it is plain HTTP with no upgrade or extra dependency, and `EventSource` reconnects automatically.
- `src/modules/observability/tests/unit/metrics-overview.support.ts` — Shared test helpers for the metrics-overview unit suite. They look up registered metrics by name, run the overview controller, and return the payload the controller passed to `successResponse`. The file does not mock `@infrastructure/http/response`. Its header says the suite does that itself, because Jest module mocks are per test file and hoist there.
- `src/modules/observability/worker-routes.ts` — Defines the Express router served by the worker process for the `observability` module. It exposes only the Prometheus scrape endpoint. Two alert counters (`queue_jobs_dead_lettered_total`, `webhook_delivery_attempts_total`) are updated only in the worker, so without this route nothing would be able to read them.

---
[[boilerplate-node-backend_INDEX|← boilerplate-node-backend index]]
