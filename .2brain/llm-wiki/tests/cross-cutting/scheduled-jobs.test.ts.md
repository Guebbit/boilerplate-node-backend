---
source: tests/cross-cutting/scheduled-jobs.test.ts
source_sha256: a1940440581d618fe964c972c67240cfe84f89c0f8eba126cadf5e77fdc0c8dd
context_sha256: 80bc67435f94acd564aae7403eba655f5fd67cbb5f1c4cf4a3c09d72ca06741e
generated_at: 2026-12-25T00:45:02.964247+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/cross-cutting/scheduled-jobs.test.ts

## Purpose
A guard test that checks every scheduled job is declared once (on a module manifest or in `src/app/jobs.ts`) and is well-formed. `docker/crontab` and the ops jobs table are generated from those declarations (`npm run regenerate`, held by `npm run check:contracts`). So the test checks that the declarations obey the rules the generators assume, rather than checking that two files agree. It also checks that the job runner ships in the production image.

## Key elements
- `JOBS`: `[...appJobs, ...resolveJobs(enabledModules)]`, which is every job in the build in crontab order.
- `describe('the declared jobs')`:
  - Canary: at least 8 jobs must exist, so an empty list means the registry moved rather than that everything agreed.
  - Job names are unique.
  - Per job: the name matches `^(?:reap|sweep):[\w-]+$`, `looksLikeCron(schedule)` is true, and `summary` is longer than 10 characters.
  - Any job whose schedule is not the daily shape `<minute> <hour> * * *` must define `staleAfter`. The reason is that the 48 h default of `ScheduledJobStale` would alert days late, or never in time for a frequent sweep.
  - Any job with a `lease` must have `lease.ttlMs > 0`.
- `describe('every scheduled job ships in the production image')`:
  - `package.json` `scripts.job` must equal `tsx scripts/ops/run-job.ts`.
  - `docker/crontab` must have at least one non-comment entry. No entry may mention `npm`, and the entries together must contain `node --import tsx scripts/ops/run-job.ts`.

## Relationships
- `src/app/jobs.ts`: provides `appJobs`, the jobs that no module owns.
- `src/modules.ts`: provides `enabledModules`, which is passed to `resolveJobs`.
- `src/kernel/registry.ts`: provides `resolveJobs`, which collects job declarations from modules.
- `scripts/docs/jobs-render.ts`: provides `looksLikeCron`, the schedule shape check. The same area of scripts holds the generator for the ops jobs table.
- `tests/support/paths.ts`: provides `REPO_ROOT`, imported as `@tests/paths`, used as the base path for reading `package.json` and `docker/crontab`.

## Notes
- The daily-schedule check is a regex shape check, not a cron parser.
- The production image copies `scripts/ops/` whole, plus only `scripts/db/` among the script folders. This is why the runner has to live under `scripts/ops/`.
- The image does not carry npm, so cron entries call `node --import tsx` directly instead of `npm run job`.
- Further background is in `docs/reference/ops.md#scheduled-jobs`.
