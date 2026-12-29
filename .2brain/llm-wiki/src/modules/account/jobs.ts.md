---
source: src/modules/account/jobs.ts
source_sha256: 9411844f59c52f9006674fabc9b1c950e09887a2976b3bd6cc4481b5ff2da08d
context_sha256: 7780f75db230044ac4383e69ba0868b02242d6bcd17b5cb9590e448817aa4b35
generated_at: 2026-12-29T06:18:16.774663+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/jobs.ts

## Purpose
Declares the scheduled jobs owned by the `account` module: the inactivity reaper, previous-email sweep, expired-export sweep, purge of accounts whose self-deletion grace period has ended, and removal of accounts whose email address was never confirmed. It binds each job's static metadata to a `run` function and, where needed, a lease.

## Key elements
- `accountJobs` (exported, `readonly JobDeclaration[]`): the job list, in order. It holds five entries, spread from `accountJobData.*` and extended with `run` (and `lease` for some):
  - `reapInactiveAccounts`: runs the local `reapInactive`. Lease TTL is 15 minutes.
  - `reapPreviousEmails`: calls `reapLapsedPreviousEmails()`, logs the count, and returns `{ cleared }`. Lease TTL is 30 minutes.
  - `reapAccountExports`: calls `reapExpiredExports()`, logs the counts, and returns `{ rows, files }`. It has no lease.
  - `reapScheduledDeletions`: runs `purgeScheduledDeletions`. Lease TTL is 15 minutes.
  - `reapUnverifiedAccounts`: runs `reapUnverifiedAccounts`. Lease TTL is 15 minutes.
- `reapInactive` (private): reads `NODE_INACTIVE_ACCOUNT_DAYS` and `NODE_INACTIVE_MINIMISE_DAYS` from `accountConfig()`. If both are `<= 0`, it logs that the reaper is disabled and resolves with all-zero `InactiveReapCounts` (`minimised`, `warned`, `softDeleted`, `hardDeleted`). Otherwise it calls `reapInactiveAccounts({ inactiveDays, minimiseDays })`.

## Relationships
- `@kernel/registry`: supplies the `JobDeclaration` type that `accountJobs` conforms to.
- `./jobs.generated`: supplies `accountJobData`, the per-job metadata spread into each declaration.
- `./config`: `accountConfig()` provides the two inactivity settings.
- `./services/*`: each job delegates its work to a service:
  - `reap-inactive`: `reapInactiveAccounts` and the `InactiveReapCounts` type.
  - `previous-email-cleanup`: `reapLapsedPreviousEmails`.
  - `export-rows`: `reapExpiredExports`.
  - `purge-deletions`: `purgeScheduledDeletions`.
  - `reap-unverified`: `reapUnverifiedAccounts`.
- `@infrastructure/adapters/logger`: used for the disabled message and the per-job completion logs.
- `@domain-primitives/time`: `MINUTE_MS` is used to compute lease TTLs.
- The integration tests `jobs.test.ts`, `reap-unverified.test.ts` and `staff-restore.test.ts` sit under `src/modules/account/tests/integration/` and are graph neighbors of this file. `module.ts` is also a neighbor, and presumably registers these jobs, but this file does not show that.

## Notes
- Leases are set on the jobs that hard-delete accounts (inactive, scheduled deletions, unverified). The comments say this guarantees "exactly one runner". The unverified reaper also sends mail. The previous-email job also has a lease, with no comment. The export sweep has none.
- Array order is deliberate: the nightly sweeps in run order, then the two hourly ones.
- The inactivity reaper is disabled when both day settings are 0. Setting only one to a positive value still runs it.
- The doc comment links to `docs/reference/ops.md#scheduled-jobs`.
