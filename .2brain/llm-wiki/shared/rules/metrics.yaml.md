---
source: shared/rules/metrics.yaml
source_sha256: 5e02862392ae9d6c8c90ed550386b9e9aacfe9163cb98bf04d2f0815658af658
context_sha256: 16c08bcd3fe8c134064e71067e98071ebf812b732cf2f97e3eab56d104ab75c6
generated_at: 2026-12-19T06:10:53.052600+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/rules/metrics.yaml

## Purpose
Declarative catalog of every infrastructure metric: its name, kind, help text, label names and (for histograms) buckets. Dashboards and alert rules are written against these names, so they are kept as data that a twin copy can reuse. Recording, `collect()` hooks and the registry remain in code. A module's own metrics stay in its own `metrics.ts`.

## Key elements
Top-level `metrics:` map. Each key is the camelCase name of the constant the code uses, with fields `name`, `kind` (`counter`, `gauge` or `histogram`), `help`, optional `labelNames`, and `buckets` (histograms only).

- **HTTP:** `httpRequestsTotal`, `httpRequestDuration` (histogram), `httpRequestErrorsTotal`, `httpInflightRequests` (gauge).
- **Database and cache:** `queryTimeoutsTotal`, `databaseOperationDuration` (histogram by collection, operation and outcome), `cacheInvalidationFailuresTotal`, `cacheRequestsTotal` (label `result`: hit, miss, stale or refresh).
- **Outbox:** `outboxEventsPublishedTotal`, `outboxEventsRetriedTotal`, `outboxEventsDeadTotal`, `outboxPendingEvents` (gauge).
- **Security and auth:** `securityEventsTotal` (label `event`, the audit action), `staleCredentialsTotal` (labels `kind`, `reason`).
- **Queues:** `queueJobsDeadLetteredTotal`, `queueHeldJobs`, `queueHeldJobsOldestAgeSeconds` (both gauges by `channel`).
- **Rate limiting:** `rateLimitStoreFallbackTotal` (label `namespace`), `rateLimitRefusalsTotal` (label `budget`).
- **Process:** `processUnhandledRejectionsTotal`, `processUptimeSeconds`, `nodejsHeapSizeLimitBytes`.
- **Crontab jobs (gauges, label `task`):** `jobLastSuccessTimestampSeconds`, `jobLastRunTimestampSeconds`, `jobStaleAfterSeconds` (`+Inf` for a job that opts out).

## Relationships
- `shared/rules/audit-actions.yaml`: `securityEventsTotal` is labelled by audit action (`event`), so its label values come from the audit action vocabulary.
- `src/modules/account/alerts.yaml`: the header says alert rules are written against these metric names. Renaming an entry's `name` can break any alert that references it.

## Notes
- Not read at boot. `npm run regenerate` writes a generated TypeScript file under `src/infrastructure/observability/` from this file, so edit the YAML and regenerate rather than editing the generated output.
- Counter names end in `_total`. Only histograms have `buckets`, in the unit their name states (seconds).
- The job gauges use the label `task`, not `job`. The scrape already adds `job="api"`, and a clashing label would be renamed `exported_job`, which no rule would match.
