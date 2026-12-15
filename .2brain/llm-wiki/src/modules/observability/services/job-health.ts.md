---
source: src/modules/observability/services/job-health.ts
source_sha256: 96221e9c8b7493a7fcd3a1d0ca18722d6fb56d7d25cd900890e749347ec35866
context_sha256: fa4131f51a9e128aebfd65aaa840e5762b881029bd826ddcb8390c78ccaed85d
generated_at: 2026-12-14T12:10:37.009274+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/observability/services/job-health.ts

## Purpose
Provides the job half of `GET /observability/health`: the last observed outcome of every crontab job. It reads this straight from each job's `leases` document with one database query. The process keeps no in-memory record of when a job last finished or whether it succeeded, so this file can't avoid I/O. In that respect it differs from `dependency-health.ts`.

## Key elements
- `jobHealth()` is the only export. It returns `Promise<ObservabilityHealthJob[]>`. It calls `listLeaseSummaries()` and maps each summary to `{ name, lastSuccessAt, lastError }`. `lastSuccessAt` is converted to an ISO-8601 string with `toISOString()` (optional chaining, so a missing date stays missing). `lastError` is passed through unchanged.

## Relationships
- `src/infrastructure/persistence/lease.ts` supplies `listLeaseSummaries`, the only data source.
- `src/types/index.ts` supplies the `ObservabilityHealthJob` wire type.
- `src/modules/observability/services/health.ts` and `src/modules/observability/services/index.ts` are neighbors in the graph. The file content doesn't show how they use it, but it is presumably the job-health source for the endpoint named in the module doc.
- `src/modules/observability/tests/unit/job-health.test.ts` is the unit test for this file.

## Notes
- The lease documents are written by `scripts/run-script.ts` for every job. For the one job also wrapped in `withLease`, `withLease` writes them too.
- The doc comment says the shape matches `ObservabilityHealth.jobs`, and that timestamps are ISO strings so they match the other timestamps this endpoint reports.
- More documentation is at `docs/reference/ops.md#scheduled-jobs`.
