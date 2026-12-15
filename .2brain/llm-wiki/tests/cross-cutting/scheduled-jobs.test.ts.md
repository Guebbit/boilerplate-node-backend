---
source: tests/cross-cutting/scheduled-jobs.test.ts
generated_at: 2026-12-14T13:00:52.071087+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/cross-cutting/scheduled-jobs.test.ts

## Purpose
A guard test that checks every scheduled job is declared exactly once (on a module manifest or in `src/app/jobs.ts`) and is well-formed. `docker/crontab` and the ops jobs table are generated from those declarations (`npm run regenerate`, enforced by `npm run check`). The test therefore checks that the declarations obey the rules the generators assume, not that two files agree. See `docs/reference/ops.md#scheduled-jobs`.

## Key elements
- `JOBS`: the combined list `[...appJobs, ...resolveJobs(enabledModules)]`, in crontab order.
- `describe('the declared jobs')`:
  - **Canary:** expects at least 8 jobs, so an empty registry fails instead of passing vacuously.
  - **Unique names:** job names must not repeat.
  - **Per-job shape (`it.each`):** each name matches `^(?:reap|sweep):[\w-]+$`, `looksLikeCron(schedule)` is true, and `summary` is longer than 10 characters.
  - **Non-daily jobs:** any job whose schedule is not `<minute> <hour> * * *` must define `staleAfter`.
  - **Leases:** any job with a `lease` must have `ttlMs > 0`.
- `describe('every scheduled job ships in the production image')`:
  - Reads the repo's `package.json` and expects `scripts.job` to be `tsx scripts/ops/run-job.ts`.
  - Reads `docker/crontab`, ignoring blank and `#` lines. It requires at least one entry, no entry mentioning `npm`, and the crontab to contain `node --import tsx scripts/ops/run-job.ts`.

## Relationships
- `src/app/jobs.ts`: provides `appJobs`, the jobs no module owns.
- `src/kernel/registry.ts`: provides `resolveJobs`, which collects module-declared jobs.
- `src/modules.ts`: provides `enabledModules`, passed to `resolveJobs`.
- `scripts/docs/jobs-render.ts`: provides `looksLikeCron`, the cron-shape validator, which this test reuses from the docs generator.
- `tests/support/paths.ts`: provides `REPO_ROOT` (imported as `@tests/paths`), used to locate `package.json` and `docker/crontab`.

## Notes
- The daily-shape regex is only a shape check, not a cron parser. The `staleAfter` rule exists because the default 48 h `ScheduledJobStale` threshold would alert days late for non-daily jobs, or never in time for frequent sweeps.
- The production image copies `scripts/ops/` whole, and of the other script folders only `scripts/db/`, so the job runner has to live under `scripts/ops/`.
- The image has no npm, so cron entries must call `node --import tsx` directly.
- The `>= 8` canary floor is documented in a comment as the core-only count: the jobs no module owns, plus those from `account`, `users`, `tasks` (overdue sweep) and `webhooks`.
