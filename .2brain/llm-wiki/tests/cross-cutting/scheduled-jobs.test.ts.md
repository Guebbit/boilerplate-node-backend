---
source: tests/cross-cutting/scheduled-jobs.test.ts
source_sha256: adbea897036dcdb866a11a82ac745318faddf8d683080389efebfdc344d71560
context_sha256: 80bc67435f94acd564aae7403eba655f5fd67cbb5f1c4cf4a3c09d72ca06741e
generated_at: 2026-12-19T04:42:29.310058+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/cross-cutting/scheduled-jobs.test.ts

## Purpose
A guard test that checks every scheduled job is declared once (on a module manifest or in `src/app/jobs.ts`) and is well-formed. `docker/crontab` and the ops jobs table are generated from those declarations (`npm run regenerate`, held by `npm run check:contracts`). So the test checks that the declarations obey the rules the generators assume, not that two files agree. It also checks that the job runner ships in the production image.

## Key elements
- `JOBS`: `[...appJobs, ...resolveJobs(enabledModules)]`, the full job list in crontab order.
- `describe('the declared jobs')`:
  - Canary test: `JOBS` must be non-empty, so a moved registry can't pass as "everything agreed".
  - Job names must be unique.
  - Per-job check (`it.each`): the name matches `^(?:reap|sweep):[\w-]+$`, `looksLikeCron(schedule)` is true, and the summary is longer than 10 characters.
  - Any job whose schedule isn't the daily shape `<minute> <hour> * * *` must define `staleAfter`. Otherwise the 48 h default of `ScheduledJobStale` would alert too late or never. This is a shape check, not a cron parser.
  - Any declared `lease` must have `ttlMs > 0`.
- `describe('every scheduled job ships in the production image')`:
  - Reads `package.json` from `REPO_ROOT`, and `scripts.job` must equal `tsx scripts/ops/run-job.ts`.
  - Reads `docker/crontab`, ignoring blank and `#` lines. It requires at least one entry, no entry may mention `npm`, and the combined text must contain `node --import tsx scripts/ops/run-job.ts`.

## Relationships
- `src/app/jobs.ts`: provides `appJobs`, the jobs no module owns.
- `src/modules.ts`: provides `enabledModules`, which is passed to `resolveJobs`.
- `src/kernel/registry.ts`: provides `resolveJobs`, which collects the jobs declared by modules.
- `scripts/docs/jobs-render.ts`: provides `looksLikeCron`, the same schedule check the docs renderer uses.
- `tests/support/paths.ts`: provides `REPO_ROOT` (imported as `@tests/paths`), used to locate the files the test reads from disk.

## Notes
- The production image copies `scripts/ops/` whole and no other script folder except `scripts/db/`. That is why the runner must live under `scripts/ops/`.
- The image has no npm, so cron entries must call `node --import tsx` directly instead of `npm run job`.
- The file's doc comment points to `docs/reference/ops.md#scheduled-jobs`.
