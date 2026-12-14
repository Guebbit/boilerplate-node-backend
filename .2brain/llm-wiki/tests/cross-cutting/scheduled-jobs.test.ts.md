---
source: tests/cross-cutting/scheduled-jobs.test.ts
source_sha256: 3e6eaddb1657b6fc30daaa5d716e147a883365fe839fd30281fb897ed6a42c4a
context_sha256: 80bc67435f94acd564aae7403eba655f5fd67cbb5f1c4cf4a3c09d72ca06741e
generated_at: 2026-12-14T08:32:34.505414+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/cross-cutting/scheduled-jobs.test.ts

## Purpose
A guard test that checks every scheduled job is declared once (on a module manifest or in `src/app/jobs.ts`) and is well-formed. `docker/crontab` and the ops jobs table are generated from these declarations (`npm run regenerate`, enforced by `npm run check`), so the test verifies the declarations obey the rules the generators assume. It also checks that the job runner ships in the production image.

## Key elements
- `JOBS`: `[...appJobs, ...resolveJobs(enabledModules)]`, every job in the build, in crontab order.
- `describe('the declared jobs')`:
  - Canary test: the list must be non-empty, so an empty list means "the registry moved", not "everything agreed".
  - Names are unique.
  - Per job (`it.each`): the name matches `^(?:reap|sweep):[\w-]+$`, `looksLikeCron(schedule)` is true, and `summary` is longer than 10 characters.
  - Jobs whose schedule isn't the daily shape `<minute> <hour> * * *` must define `staleAfter`. This is a shape check, not a cron parser. The stated reason is that the 48 h default of `ScheduledJobStale` would page days late for them.
  - Any `lease` must have `ttlMs > 0`.
- `describe('every scheduled job ships in the production image')`:
  - `package.json` `scripts.job` must equal `tsx scripts/ops/run-job.ts`.
  - `docker/crontab` must have at least one non-comment entry, none may mention `npm`, and it must contain `node --import tsx scripts/ops/run-job.ts`.

## Relationships
- `src/app/jobs.ts`: provides `appJobs`, the app-level jobs that no module owns.
- `src/kernel/registry.ts`: `resolveJobs` collects the jobs declared by modules.
- `src/modules.ts`: `enabledModules` is the module set passed to `resolveJobs`.
- `scripts/docs/jobs-render.ts`: supplies `looksLikeCron`, which the generator side also uses.
- `tests/support/paths.ts`: supplies `REPO_ROOT` (imported as `@tests/paths`), used to locate the files the image checks read.

## Notes
- The production image copies `scripts/ops/` whole, and no other script folder except `scripts/db/`. That is why the runner must live in `scripts/ops/`.
- The image has no npm, so cron entries must call `node --import tsx` directly rather than `npm run job`.
- The doc reference is `docs/reference/ops.md#scheduled-jobs`.
