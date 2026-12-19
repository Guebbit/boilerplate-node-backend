---
tags:
  - 2brain
  - 2brain/module
  - project/target-repo
type: module
module: src/modules/observability/
files: 44
updated: 2026-12-19T06:45:06.343469+00:00
---

# src/modules/observability/

## Purpose

The `observability` module is the operator-facing view of the running service. It exposes health, a metrics overview, a live Server-Sent Events (SSE) stream, a Prometheus scrape endpoint, and an incident audit trail, all under `/observability/*`. It also owns the alert rules, contracts, permissions and config that go with those endpoints.

## Key parts

- **Wiring**
  - `module.ts` is the manifest entry. It registers routes, config and locales with the kernel's `AppModule` registry, and it collects the totals other modules contribute to the overview.
  - `routes.ts` is the route table, mounted at `/observability`. Guards are chosen per route. `/events` uses cookie auth and `/metrics` uses a bearer credential. The other three routes use the standard admin auth chain.
  - `index.ts` is the public barrel. It is the only surface a sibling module may import from.
  - `config.ts` holds the scrape credential and the telemetry-sink settings (Loki, Faro).
- **Controllers (`controllers/`)**
  - These cover health, metrics overview, the Prometheus metrics text, the SSE events stream, and the incident audit.
  - They are thin. Most of the payload building lives in services.
  - The overview controller looks up domain counters by metric name on the shared prom-client registry instead of importing the domains.
- **Services (`services/`)**
  - `services/index.ts` gathers them into one `observabilityService` object.
  - `health.ts` assembles the health payload from `dependency-health.ts` (in-memory readiness), `job-health.ts` (last outcome per crontab job, read from `leases`) and `parked-jobs.ts` (dead-letter depth per queue, read from the broker).
  - `stream.ts` is the SSE stream.
  - `process-snapshot.ts` reads memory and uptime in one place, so every endpoint publishes the same numbers.
  - `figures.ts` is the registry of named totals that other modules contribute to the overview.
- **Metrics helpers**
  - `metrics.ts` defines the `dependency_up` gauge that feeds the `DependencyUnavailable` alert.
  - `http-readback.ts` turns the shared HTTP Prometheus metrics into totals and approximate p50/p95 latency.
  - `metrics-scraper.ts` is the static bearer guard for the scrape endpoint. It is deliberately kept off the barrel.
- **Security and audit**
  - `audit.ts` registers the module's audit action by augmenting infrastructure's `AuditActionMap`. The action covers a scrape with the wrong bearer token.
  - `authorization.yaml` declares the permission rule and rule set. `authorization-roles.yaml` declares which roles get them.
- **Contracts and alerts (YAML)**
  - `openapi.yaml` and `asyncapi.yaml` hold the HTTP and SSE contracts. The AsyncAPI file is a standalone slice that a bundler merges into the root contracts.
  - `alerts.yaml` and `alerts.test.yaml` hold the alert rules and their promtool-style tests.
  - `npm run regenerate` joins the alert and role files into generated root files.
- **Tests (`tests/`)**
  - `contract/` pins the JSON response shapes and the 401/403 bodies.
  - `integration/` covers session-cookie auth on the SSE stream.
  - `unit/` covers the health fold, `dependency_up`, figures, job health, HTTP read-back, the metrics overview and the scraper guard.

## How it connects

- **`audit-logs`**: `GET /observability/audit` reads incident events from it. This is the one place the module reads beyond its own process snapshot. It exposes incidents only, never what a tenant's customers did.
- **`infrastructure/` (`http`, `adapters`, and the observability metrics)**: the module builds on the shared HTTP response helpers, the HTTP Prometheus metrics, and the queue adapter that backs parked-job depth. It also extends infrastructure's audit-action type.
- **`account`**: the overview reads account counters from the shared prom-client registry by name. It does not import them, so removing a domain doesn't break compilation here. Other modules, such as `users`, can contribute totals through `AppModule.figures`.
- **`scripts/`, `scripts/contracts/`, `shared/`, repo root**: `npm run regenerate` and the contract bundling and linting scripts consume this module's YAML. They produce `shared/rules/authorization-roles.generated.yaml` and `docker/observability/prometheus.alert-rules.yaml`.

## Where to start

- `module.ts`, to see how the module is registered and what it exposes.
- `routes.ts`, for the endpoint list and the auth guard on each route.
- Then `services/health.ts` and `services/stream.ts`, which hold the main payload logic.

## Connected modules
```mermaid
flowchart LR
    m_src_modules_observability["src/modules/observability/"]
    m_scripts["scripts/<br/>93 files"]
    m_scripts_contracts["scripts/contracts/<br/>47 files"]
    m_shared["shared/<br/>26 files"]
    m_src["src/<br/>64 files"]
    m_src_infrastructure["src/infrastructure/<br/>94 files"]
    m_src_infrastructure_adapters["src/infrastructure/adapters/<br/>36 files"]
    m_src_infrastructure_http["src/infrastructure/http/<br/>33 files"]
    m_src_modules_account["src/modules/account/<br/>182 files"]
    m_src_modules_audit_logs["src/modules/audit-logs/<br/>23 files"]
    m_src_modules_users["src/modules/users/<br/>72 files"]
    m_src_modules_observability --- m_scripts
    m_src_modules_observability --- m_scripts_contracts
    m_src_modules_observability --- m_shared
    m_src_modules_observability --- m_src
    m_src_modules_observability --- m_src_infrastructure
    m_src_modules_observability --- m_src_infrastructure_adapters
    m_src_modules_observability --- m_src_infrastructure_http
    m_src_modules_observability --- m_src_modules_account
    m_src_modules_observability --- m_src_modules_audit_logs
    m_src_modules_observability --- m_src_modules_users
    style m_src_modules_observability stroke-width:3px
```

[[target-repo_ROOT|/ (repository root)]] · [[target-repo_scripts|scripts/]] · [[target-repo_scripts_contracts|scripts/contracts/]] · [[target-repo_shared|shared/]] · [[target-repo_src|src/]] · [[target-repo_src_infrastructure|src/infrastructure/]] · [[target-repo_src_infrastructure_adapters|src/infrastructure/adapters/]] · [[target-repo_src_infrastructure_http|src/infrastructure/http/]] · [[target-repo_src_modules_account|src/modules/account/]] · [[target-repo_src_modules_audit-logs|src/modules/audit-logs/]] · [[target-repo_src_modules_users|src/modules/users/]]

## Files
- `src/modules/observability/alerts.test.yaml` — Promtool-style unit tests for the alert rules in `src/modules/observability/alerts.yaml`. The file holds test cases only. Per its header comment, `npm run regenerate` joins it into a generated Prometheus alert-rules test file. The `rule_files` setting and the interval belong to that generated root file.
- `src/modules/observability/alerts.yaml` — Defines the observability module's Prometheus alert rules. `npm run regenerate` joins this file with other modules' alert groups into `docker/observability/prometheus.alert-rules.yaml`. The file holds rules only. The root file owns the header and any other groups.
- `src/modules/observability/asyncapi.yaml` — The observability module's AsyncAPI 3.0.0 contract for the Server-Sent Events (SSE) stream served at `/observability/events`. It is a complete, standalone document, so it can be linted on its own (`npm run lint:asyncapi:modules`). It is also a "slice": a bundler merges its server, channels, operations and components into the contracts at the repo root. The module owns these channels because it owns the route.
- `src/modules/observability/audit.ts` — Declares the audit action strings emitted by the observability module and registers them with the infrastructure layer. It does this by augmenting infrastructure's `AuditActionMap` type rather than editing infrastructure directly. The only action covers an attack on the scrape credential: a `/observability/metrics` scrape with the wrong bearer token.
- `src/modules/observability/authorization-roles.yaml` — Declares which permissions the observability module grants to each role and audience. Its contents are merged into `shared/rules/authorization-roles.generated.yaml` when `npm run regenerate` runs. The file header points to `docs/understand/authorization-model.md` for background.
- `src/modules/observability/authorization.yaml` — Declares the authorization vocabulary for the `observability` module: one permission rule and one rule set that bundles it. It covers health, metrics and the operational audit, which concern the installation as a whole rather than one tenant's content.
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
- `src/modules/observability/module.ts` — Manifest entry for the `observability` module, the operator-facing view of the running service: health, a metrics overview, the live SSE stream, the Prometheus scrape endpoint, and the audit trail. It wires the module's routes, config and locales into the kernel's `AppModule` registry and collects the totals other modules contribute to the overview.
- `src/modules/observability/openapi.yaml` — OpenAPI 3.1.0 contract for the observability module (version `0.1.0`). It describes the operational endpoints under `/observability/*`: live events, health, Prometheus metrics, a JSON metrics overview, and recent incidents from the audit trail. All operations use the single `Observability` tag (`x-family: Core`).
- `src/modules/observability/routes.ts` — Route table for the operator dashboard's observability endpoints, exported as an Express `router` (mounted at `/observability`). Guards are chosen per route rather than shared: `/events` and `/metrics` are called by clients that can't carry the ordinary admin JWT (a browser `EventSource` and a Prometheus scraper), while the other three routes use the standard admin auth chain.
- `src/modules/observability/services/dependency-health.ts` — Reports the current readiness of every backing service (database, cache, queue) in one shared vocabulary. It backs `GET /observability/health` and is deliberately separate from liveness (`GET /livez`), so a degraded dependency never triggers a container restart. It does no I/O: each dependency already tracks its own state, so this only reads memory.
- `src/modules/observability/services/figures.ts` — Holds the module-level registry of "figures" (named totals that other modules contribute to the metrics overview via `AppModule.figures`) and reads them on demand. The file names no figure itself and imports no sibling module.
- `src/modules/observability/services/health.ts` — Builds the payload for `GET /observability/health`: dependency state, telemetry sink configuration, process and system resources, and each job's last outcome. It lives with the observability services so the payload shape stays next to the readers it assembles, not in the controller that serves it.
- `src/modules/observability/services/index.ts` — Barrel file for the observability module's services. It gathers the service functions into a single `observabilityService` object, so the rest of the codebase has one entry point for the module's payloads and probes.
- `src/modules/observability/services/job-health.ts` — Provides the job half of `GET /observability/health`: the last observed outcome of every crontab job. It reads this straight from each job's `leases` document with one database query. The process keeps no in-memory record of when a job last finished or whether it succeeded, so this file can't avoid I/O. In that respect it differs from `dependency-health.ts`.
- `src/modules/observability/services/parked-jobs.ts` — Provides the queue half of `GET /observability/health`: each worker queue's current dead-letter ("parked") depth, read live from the broker. Unlike the dependency-health service, it does I/O, because a queue's parked count isn't held in this process's memory. It is a thin wrapper over the queue adapter.
- `src/modules/observability/services/process-snapshot.ts` — Provides a single function that reads process memory and uptime together, so the SSE stream and two REST endpoints publish consistent numbers instead of each calling `process.memoryUsage()`/`process.uptime()` separately. All units are bytes (memory) and whole seconds (uptime).
- `src/modules/observability/services/stream.ts` — Streams live process/runtime metrics to dashboards over Server-Sent Events (SSE). SSE was chosen over WebSockets because the data flows one way (server to dashboard), it is plain HTTP with no upgrade or extra dependency, and `EventSource` reconnects automatically.
- `src/modules/observability/tests/contract/api.contract.test.ts` — Contract tests for the `/observability` module's HTTP API. The three JSON endpoints (health, metrics overview, audit page) build their responses by hand rather than through a shared serializer, so their shapes can drift from the spec unnoticed. These tests pin the shapes. They also check each route's 401/403 refusal bodies. `GET /events` is an endless SSE stream and is read only up to its first event. `stream.test.ts` covers what the frames contain.
- `src/modules/observability/tests/integration/events-auth.test.ts` — Integration tests for the session-cookie authentication of the `GET /observability/events` SSE stream. `EventSource` cannot set request headers, so the stream authenticates with the `__Host-session` cookie. The file covers cases beyond the contract tests: forged cookies, revoked sessions, and an open stream's periodic recheck surviving a refresh rotation.
- `src/modules/observability/tests/unit/dependency-health.test.ts` — Unit tests that pin the readiness "fold" in `services/dependency-health` with every dependency's state controlled. The contract suite can only check that the payload uses the four state words, since the actual values depend on the runner's `.env`. This file fixes the mapping itself, including two easy-to-invert cases: `disabled` must not degrade a service, and `connecting` must not read as broken.
- `src/modules/observability/tests/unit/dependency-up.test.ts` — Unit tests for the `dependency_up` Prometheus gauge. They pin down how the readiness vocabulary (`ready`, `unavailable`, `connecting`, `disabled`) maps to a gauge value of 1, 0, or no sample at all. The header comment notes that the `DependencyUnavailable` alert relies on this mapping.
- `src/modules/observability/tests/unit/figures.test.ts` — Unit tests for `readFigures` in the observability module's figures service. The tests cover the totals that other modules register for the overview: what `readFigures` returns when none are registered, when a figure is zero, when it rejects, and when it throws synchronously. The keys and numbers belong to the registering modules and are tested there.
- `src/modules/observability/tests/unit/get-observability-events.test.ts` — Unit tests for the `GET /observability/events` controller. They verify that the handler passes the raw Express response, the authenticated caller's id, and a permission-recheck callback to the SSE metrics streamer, and that it writes nothing to the response itself. The recheck matters because a long-lived stream has no "next request" on which a revoked caller would otherwise lose access.
- `src/modules/observability/tests/unit/get-observability-metrics.test.ts` — Unit tests for the `GET /observability/metrics` Prometheus scrape handler (`getObservabilityMetrics`). They cover the success path and a failed collection. On failure, the handler must still answer with a valid empty exposition body rather than an error page, because a scraper would otherwise log a format error on top of the outage.
- `src/modules/observability/tests/unit/health-identity.test.ts` — Unit tests for the two identity fields in the `GET /observability/health` payload, `environment` and `service`. These fields say which process answered. The tests call `buildObservabilityHealth()` and check only those two fields.
- `src/modules/observability/tests/unit/http-readback.test.ts` — Unit tests for the HTTP latency read-back helpers in `src/modules/observability/http-readback.ts`. They cover the pure histogram-percentile calculation and the end-to-end path that records a request metric and reads the percentile back.
- `src/modules/observability/tests/unit/job-health.test.ts` — Unit tests for `jobHealth`, the job half of `GET /observability/health`. The suite guards a wire-shape guarantee: `leases` stores `lastSuccessAt` as a `Date`, while the `ObservabilityHealth.jobs` contract declares an ISO-8601 string, like every other timestamp that endpoint reports. A leaked `Date` serialises identically through `JSON.stringify`, so a contract test would still pass. The bug only shows up when something reads the field without going through JSON.
- `src/modules/observability/tests/unit/metrics-overview.support.ts` — Shared test helpers for the metrics-overview unit suite. They look up registered metrics by name, run the overview controller, and return the payload the controller passed to `successResponse`. The file does not mock `@infrastructure/http/response`. Its header says the suite does that itself, because Jest module mocks are per test file and hoist there.
- `src/modules/observability/tests/unit/metrics-overview.test.ts` — Unit tests for the `GET /observability/metrics/overview` endpoint, checking that the domain rows carry real numbers. The controller looks up each counter by metric name on the shared prom registry instead of importing `account` directly. A renamed metric or an unregistered module would therefore silently degrade to zero. This spec has one test per wired row, each incrementing the real counter. It also tests the absent-counter path.
- `src/modules/observability/tests/unit/metrics-scraper.test.ts` — Unit tests for `isMetricsScraper`, the credential guard on `GET /observability/metrics`. This guard is the only credential check that bypasses the JWT middleware (Prometheus cannot log in). The tests pin three properties: deny by default, a required `Bearer` scheme, and no throw on length mismatches.
- `src/modules/observability/tests/unit/parked-jobs.test.ts` — Unit tests for `queueHealth`, the queue half of `GET /observability/health`. They check that `queueHealth` passes the result of `parkedCounts()` straight through with no transformation. The behavior of `parkedCounts` itself (channel handling, broker calls) is tested elsewhere, in `tests/unit/infrastructure/adapters/queue.test.ts`. This file covers only the wiring.
- `src/modules/observability/tests/unit/routes.test.ts` — Unit tests for the observability route table. They pin down which endpoints are mounted, in what order, and which guard chain protects each one. They also cover the worker process's separate router, which serves only the metrics scrape.
- `src/modules/observability/tests/unit/stream.test.ts` — Unit tests for the SSE metrics stream in `src/modules/observability/services/stream.ts`. The header comment says the suite targets three behaviors that fail silently and are only visible from outside the module: the wire format (`event:`/`data:` lines and the blank-line frame terminator), teardown on disconnect (both intervals cleared, the `Set` entry deleted), and error absorption (a rejected metrics read or a `write()` to a dropped socket must not escape an interval callback). `getHttpRequestCounters` is mocked and the clock is faked, so frames are deterministic.
- `src/modules/observability/worker-routes.ts` — Defines the Express router served by the worker process for the `observability` module. It exposes only the Prometheus scrape endpoint. Two alert counters (`queue_jobs_dead_lettered_total`, `webhook_delivery_attempts_total`) are updated only in the worker, so without this route nothing would be able to read them.

---
[[target-repo_INDEX|← target-repo index]]
