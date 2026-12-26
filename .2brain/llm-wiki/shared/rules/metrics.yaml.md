---
source: shared/rules/metrics.yaml
source_sha256: 31a2714df9896913ae0b8cf951c0c13fa2f65b5f4c41140e7b6e669150a87a18
context_sha256: 16c08bcd3fe8c134064e71067e98071ebf812b732cf2f97e3eab56d104ab75c6
generated_at: 2026-12-24T23:39:24.155818+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/rules/metrics.yaml

## Purpose
Declarative catalogue of every infrastructure metric: its name, kind, help text, label names and (for histograms) buckets. Dashboards and alert rules are written against these names, so they are kept as data that a twin copy of the codebase can reuse. Recording, `collect()` hooks and the metric registry remain in code. A module's own metrics live in its own `metrics.ts`, not here.

## Key elements
All entries sit under the top-level `metrics:` map. Each key is the camelCase name of the constant the code uses. Each entry has `name` (the Prometheus name), `kind`, `help` and, where relevant, `labelNames`. Only histograms have `buckets`, in the unit the name states. Counter names end in `_total`.

- **HTTP**
  - `httpRequestsTotal`, `httpRequestErrorsTotal`: counters labelled `method, route, status_code`.
  - `httpRequestDuration`: histogram in seconds, labelled `method, route`.
  - `httpInflightRequests`: gauge, no labels.
- **Database and cache**
  - `queryTimeoutsTotal`: queries stopped at the server time limit (`MaxTimeMSExpired`) and answered 503.
  - `databaseOperationDuration`: histogram labelled `collection, operation, outcome`.
  - `cacheRequestsTotal`: labelled `result` (hit, miss, stale, refresh).
  - `cacheInvalidationFailuresTotal`: labelled `tag`.
- **Outbox**
  - `outboxEventsPublishedTotal`, `outboxEventsRetriedTotal`, `outboxEventsDeadTotal`: counters.
  - `outboxPendingEvents`: gauge.
- **Security and auth**
  - `securityEventsTotal`: labelled `event` (the audit action).
  - `staleCredentialsTotal`: labelled `kind, reason`.
- **Queues**
  - `queueJobsDeadLetteredTotal`: labelled `queue`.
  - `queueHeldJobs` and `queueHeldJobsOldestAgeSeconds`: gauges labelled `channel`.
- **Rate limiting**
  - `rateLimitStoreFallbackTotal`: labelled `namespace`.
  - `rateLimitRefusalsTotal`: labelled `budget`.
- **Process**
  - `processUnhandledRejectionsTotal`
  - `processUptimeSeconds`
  - `nodejsHeapSizeLimitBytes`
- **Crontab jobs**
  - `jobLastSuccessTimestampSeconds`, `jobLastRunTimestampSeconds`, `jobStaleAfterSeconds`: gauges labelled `task`.

## Relationships
- `shared/rules/audit-actions.yaml`: `securityEventsTotal` is labelled by audit action, so its `event` label values presumably come from that file's actions. The file content does not show how they are linked.
- `src/modules/account/alerts.yaml`: no interaction is visible in this file. It is a neighbor in the graph, and the header says alert rules are written against these metric names.

## Notes
- This file is not read at boot. `npm run regenerate` writes `src/infrastructure/observability/metrics.generated.ts` from it, so edit this YAML and regenerate rather than editing the generated TypeScript.
- The crontab job metrics use the label `task`, not `job`. The scrape adds its own `job="api"`, and a clashing label would be renamed `exported_job`, which no rule would match.
- `jobStaleAfterSeconds` reports `+Inf` for a job that opts out of staleness.
- `queueHeldJobsOldestAgeSeconds` is absent when no job is held.
- Renaming a `name` breaks dashboards and alerts that reference it.
