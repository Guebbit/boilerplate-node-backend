---
source: src/modules/webhooks/jobs.ts
source_sha256: f6a322b41779f052072de786e733ddabe8cea0a3c8c5b2c0546d0924108a4d70
context_sha256: 49499c2b67ebac1e727f0840cba752bc0ded89a501474082c8c29f47cadd446a
generated_at: 2026-12-14T12:36:50.000041+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/webhooks/jobs.ts

## Purpose
Declares the scheduled jobs owned by the `webhooks` module. Currently that is a single job, the delivery retry sweep. The kernel registry picks up this list. See `docs/reference/ops.md#scheduled-jobs` for the reference docs.

## Key elements
- `webhooksJobs`: a `readonly JobDeclaration[]` export with one entry. The entry spreads `webhooksJobData.sweepWebhookRetries` (imported from `./jobs.generated`) and adds a `run` function. `run` calls `sweepDueWebhookDeliveries()` and takes no arguments.

## Relationships
- `src/kernel/registry.ts`: provides the `JobDeclaration` type, which is imported as a type only. This file does not call the registry directly.
- `src/modules/webhooks/services/sweep.ts`: provides `sweepDueWebhookDeliveries`, which the job's `run` calls.
- `src/modules/webhooks/module.ts`: a neighbor in the dependency graph. It is the likely consumer of `webhooksJobs`, but this file does not show that.
- `tests/integration/ops-webhook-retry-job.test.ts`: an integration test related to this job.

## Notes
- The job's metadata comes from `./jobs.generated`, so it is not defined in this file. Per the `.generated` naming, that file is probably produced by tooling. Look there, or at its source, to find the job's identifier and schedule. Neither appears here.
- This file only wires the declaration to the sweep function. The retry logic is in `src/modules/webhooks/services/sweep.ts`.
