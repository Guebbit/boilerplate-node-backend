---
source: tests/cross-cutting/scheduled-jobs.test.ts
generated_at: 2026-12-19T06:29:47.707738+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/cross-cutting/scheduled-jobs.test.ts

## Purpose
A guard test asserting that every scheduled job is declared exactly once (on a module manifest or in `src/app/jobs.ts`) and is well-formed. `docker/crontab` and the ops jobs table are generated from those declarations, so this test checks that the declarations obey the rules the generators assume. It also checks that the job runner ships in the production image. The test cites `docs/reference/ops.md#scheduled-jobs`.

## Key elements
- `JOBS`: `[...appJobs, ...resolveJobs(enabledModules)]`. This is every job in the build, in crontab order.
- `describe('the declared jobs')`:
  - **Canary:** expects at least 8 jobs, so an empty list means the registry moved rather than that everything agreed. The comment explains the floor as the jobs no module owns plus those of `account`, `users`, `tasks` (overdue sweep) and `webhooks`.
  - **Unique names:** each job name appears once.
  - **Per-job shape (`it.each`):** the name matches `/^(?:reap|sweep):[\w-]+$/`, `looksLikeCron(schedule)` is true, and `summary` is longer than 10 characters.
  - **Non-daily jobs:** any job whose schedule is not `<minute> <hour> * * *` must define `staleAfter`. The reason given is that the 48 h `ScheduledJobStale` default would page too late. The check is a shape test, not a cron parser.
  - **Leases:** any job with a `lease` must have `ttlMs > 0`.
- `describe('every scheduled job ships in the production image')`:
  - Reads `package.json` from `REPO_ROOT`. `scripts.job` must equal `tsx scripts/ops/run-job.ts`.
  - Reads `docker/crontab` and drops blank and `#` lines. It requires at least one entry, requires that no entry mentions `npm`, and requires the joined entries to contain `node --import tsx scripts/ops/run-job.ts`.

## Relationships
- `src/app/jobs.ts`: provides `appJobs`, the jobs not owned by any module.
- `src/modules.ts`: provides `enabledModules`, which is passed to `resolveJobs`.
- `src/kernel/registry.ts` (imported as `@kernel/registry`): provides `resolveJobs`, which collects module-declared jobs.
- `scripts/docs/jobs-render.ts`: provides `looksLikeCron`, which validates schedule shape. It belongs to the docs renderer that builds the ops jobs table.
- `tests/support/paths.ts` (imported as `@tests/paths`): provides `REPO_ROOT`, used to locate `package.json` and `docker/crontab`.

## Notes
- The comment says `npm run regenerate` produces the crontab and docs table, and `npm run check:contracts` holds them in sync.
- The image copies `scripts/ops/` whole and no other script folder except `scripts/db/`, so the runner must live under `scripts/ops/`.
- Cron entries must call node directly, because the image does not carry npm.
- The test reads `package.json` and `docker/crontab` directly from disk. They are not graph neighbors.
