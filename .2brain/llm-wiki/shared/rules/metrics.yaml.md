---
source: shared/rules/metrics.yaml
source_sha256: 5e02862392ae9d6c8c90ed550386b9e9aacfe9163cb98bf04d2f0815658af658
context_sha256: f6068d81f33ce7b93e96d7f423335681bd9ac8809b1c39e35b5c673d301d334b
generated_at: 2026-12-14T07:33:41.622180+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/rules/metrics.yaml

## Purpose
Declarative catalogue of every infrastructure metric: its name, kind, help text, label names and (for histograms) buckets. Dashboards and alert rules are written against these names, so they are kept as data that a twin copy of the project can reuse. Recording, `collect()` hooks and the registry remain code, and a module's own metrics stay in its `metrics.ts`.

## Key elements
Each entry under `metrics:` is keyed by the camelCase name of the constant used in code, with fields `name`, `kind` (`counter`, `gauge` or `histogram`), `help`, optional `labelNames`, and `buckets` (histograms only). Groups:

- **HTTP:** `httpRequestsTotal`, `httpRequestDuration` (histogram), `httpRequestErrorsTotal`, `httpInflightRequests` (gauge).
- **Database/queries:** `queryTimeoutsTotal` (MaxTimeMSExpired, answered 503), `databaseOperationDuration` (histogram by collection, operation, outcome).
- **Cache:** `cacheRequestsTotal` (label `result`: hit, miss, stale, refresh), `cacheInvalidationFailuresTotal` (label `tag`; Redis unreachable).
- **Outbox:** `outboxEventsPublishedTotal`, `outboxEventsRetriedTotal`, `outboxEventsDeadTotal`, `outboxPendingEvents` (gauge).
- **Security/auth:** `securityEventsTotal` (label `event`, an audit action), `staleCredentialsTotal` (labels `kind`, `reason`).
- **Queues:** `queueJobsDeadLetteredTotal`, `queueHeldJobs`, `queueHeldJobsOldestAgeSeconds` (gauges for the durable fallback queue while the broker is down).
- **Rate limiting:** `rateLimitStoreFallbackTotal` (label `namespace`), `rateLimitRefusalsTotal` (label `budget`; 429s).
- **Process:** `processUnhandledRejectionsTotal`, `processUptimeSeconds`, `nodejsHeapSizeLimitBytes`.
- **Crontab jobs:** `jobLastSuccessTimestampSeconds`, `jobLastRunTimestampSeconds`, `jobStaleAfterSeconds` (all labelled `task`).

## Relationships
- `shared/rules/audit-actions.yaml`: `securityEventsTotal` is described as labelled by audit action, so its `event` label values correspond to the audit actions defined there. The file itself does not reference that file directly.

## Notes
- Not read at boot. According to the file's header, `npm run regenerate` writes a generated TypeScript metrics module under `src/infrastructure/observability/` from it; edit the YAML, not the generated output.
- Counter names must end in `_total`. Only histograms have `buckets`, in the unit the name states (seconds).
- The crontab job metrics use the label `task` rather than `job`, because the scrape adds `job="api"` and a clashing label would be renamed `exported_job`, which no rule would match.
- `jobStaleAfterSeconds` is `+Inf` for a job that opts out of staleness.
- `queueHeldJobsOldestAgeSeconds` is absent when no job is held.
- Renaming a `name` value breaks dashboards and alert rules written against it.
