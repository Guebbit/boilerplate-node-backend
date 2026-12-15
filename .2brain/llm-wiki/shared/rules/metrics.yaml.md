---
source: shared/rules/metrics.yaml
generated_at: 2026-12-14T10:23:41.265266+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/rules/metrics.yaml

## Purpose
Declarative catalogue of every infrastructure metric: its name, kind, help text, label names and histogram buckets. Dashboards and alert rules are written against these names, so they are kept as data that a twin copy can reuse. Recording, `collect()` hooks and the registry remain code, and a module's own metrics stay in its own `metrics.ts`.

## Key elements
Top-level `metrics:` map, keyed by the camelCase name of the constant used in code. Each entry has `name`, `kind` (`counter`, `gauge` or `histogram`), `help`, optional `labelNames`, and `buckets` (histograms only).

- **HTTP**: `httpRequestsTotal`, `httpRequestDuration` (histogram), `httpRequestErrorsTotal`, `httpInflightRequests` (gauge).
- **Database/cache**: `queryTimeoutsTotal`, `databaseOperationDuration` (histogram by collection, operation, outcome), `cacheInvalidationFailuresTotal`, `cacheRequestsTotal` (label `result`: hit, miss, stale, refresh).
- **Outbox**: `outboxEventsPublishedTotal`, `outboxEventsRetriedTotal`, `outboxEventsDeadTotal`, `outboxPendingEvents` (gauge).
- **Security/auth**: `securityEventsTotal` (label `event`, an audit action), `staleCredentialsTotal` (labels `kind`, `reason`).
- **Queues**: `queueJobsDeadLetteredTotal`, `queueHeldJobs`, `queueHeldJobsOldestAgeSeconds`.
- **Rate limiting**: `rateLimitStoreFallbackTotal`, `rateLimitRefusalsTotal`.
- **Process**: `processUnhandledRejectionsTotal`, `processUptimeSeconds`, `nodejsHeapSizeLimitBytes`.
- **Crontab jobs**: `jobLastSuccessTimestampSeconds`, `jobLastRunTimestampSeconds`, `jobStaleAfterSeconds`, all labelled by `task`.

## Relationships
- `shared/rules/audit-actions.yaml`: `securityEventsTotal` is described as labelled by audit action, so its `event` label values relate to the actions defined there.
- `src/modules/account/alerts.yaml`: alert rules are written against the metric names defined here (per the header comment). The file itself does not say which metrics that file uses.

## Notes
- Not read at boot. Per the header comment, `npm run regenerate` writes a generated TypeScript file (`metrics.generated.ts` under `src/infrastructure/observability/`) from this YAML, so change the YAML and regenerate rather than editing the output by hand.
- Counter names end in `_total`. Only histograms have `buckets`, in the unit the name states (seconds).
- The crontab job metrics use the label `task`, not `job`, because the scrape adds its own `job="api"` and a clashing label would be renamed `exported_job`, which no rule would match.
- `jobStaleAfterSeconds` is `+Inf` for a job that opts out of staleness checks.
