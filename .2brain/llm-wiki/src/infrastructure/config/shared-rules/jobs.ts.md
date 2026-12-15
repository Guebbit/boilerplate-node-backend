---
source: src/infrastructure/config/shared-rules/jobs.ts
source_sha256: 7b28095f207bbb01080b0a7b550f0a234c5caaa3df3e03913a3a246828683a9b
context_sha256: 6488309a4142b61a75574bb4a2e33ffa26449dabe98991994566057f5aa7bfb2
generated_at: 2026-12-14T10:38:39.757145+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/config/shared-rules/jobs.ts

## Purpose
Defines the Zod schema for a scheduled job's *data*, as written in `shared/rules/jobs.yaml` (the kernel's jobs) and in the `jobs:` block of each module's `module.yaml`. It covers only what the crontab, the ops table and the stale-job alerts need: name, cron schedule, summary and `staleAfter`. Code-side concerns (`run`, the lease, what the job needs booted) stay out of it. `JobDeclaration` in `@kernel/registry` combines this data with that code.

## Key elements
- `jobDataSchema` (not exported): a strict object with these fields:
  - `name`: must match `reap:<kebab>` or `sweep:<kebab>`. `reap:*` is for jobs that delete or scrub, `sweep:*` for jobs that retry or drain. Names are unique repo-wide.
  - `schedule`: five-field cron expression in the container's time zone (UTC). It is checked only by the `CRON_SHAPE` regex, which allows digits and `* / , -`. It is a shape check, not a cron parser.
  - `summary`: non-empty one-liner. It becomes the comment above the job's `docker/crontab` entry.
  - `staleAfter` (optional): a positive integer number of seconds without a success before `ScheduledJobStale` or `FrequentSweepStale` fires, or the literal `'none'` to opt out of both. When absent, it defaults to two days (`DEFAULT_STALE_AFTER_SECONDS`).
- `JobData`: the parsed type of one job's data.
- `jobsBlockSchema`: `z.record(z.string(), jobDataSchema)`. Jobs are keyed by the handle the generated TypeScript exports them under. This is the shape of a module's `jobs:` block.
- `jobsSchema`: `z.strictObject({ jobs: jobsBlockSchema })`, the shape of `shared/rules/jobs.yaml`.

## Relationships
The file's graph neighbors are `scripts/contracts/generate-shared-rule-schemas.ts`, `scripts/docs/module-descriptor.ts`, `src/infrastructure/config/shared-rules/registry.ts` and `tests/unit/infrastructure/config/ops-rules-schemas.test.ts`. Only the following is visible from this file alone:
- `@kernel/registry` is named in the header comment as the home of `JobDeclaration`, which extends this data with code.

## Notes
- Both schemas are strict: an unknown key is treated as a typo, or as behaviour that belongs in code.
- A job that does not run daily should declare `staleAfter` explicitly, set to more than its lease plus two intervals.
- The header comment requires relative imports only (it points to `load.ts` in the same directory for the reason); the file imports only `zod`.
