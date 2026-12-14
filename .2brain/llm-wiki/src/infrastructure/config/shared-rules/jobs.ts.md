---
source: src/infrastructure/config/shared-rules/jobs.ts
source_sha256: 7b28095f207bbb01080b0a7b550f0a234c5caaa3df3e03913a3a246828683a9b
context_sha256: 6488309a4142b61a75574bb4a2e33ffa26449dabe98991994566057f5aa7bfb2
generated_at: 2026-12-14T07:47:52.691206+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/config/shared-rules/jobs.ts

## Purpose
Defines the Zod schemas for a scheduled job's *data*, as written in `shared/rules/jobs.yaml` (the kernel's jobs) and in the `jobs:` block of each module's YAML descriptor. It covers only what the crontab, the ops table and the stale-job alerts need: name, cron schedule, summary and `staleAfter`. Behaviour (`run`, the lease, what the job needs booted) stays in code. `JobDeclaration` in `@kernel/registry` combines this data with that code.

## Key elements
- `jobDataSchema` (not exported): a strict object with these fields:
  - `name`: must match `reap:*` or `sweep:*` followed by kebab-case lowercase alphanumerics. `reap` is for jobs that delete or scrub; `sweep` is for jobs that retry or drain. Names are unique repo-wide.
  - `schedule`: a five-field cron expression in the container's time zone (UTC). It is checked only by the `CRON_SHAPE` regex, which allows digits and `* / , -`. This is a shape check, not a parser.
  - `summary`: a non-empty one-line description. It is used as the comment above the job's `docker/crontab` entry.
  - `staleAfter` (optional): a positive integer number of seconds without a success before `ScheduledJobStale` or `FrequentSweepStale` fires. The literal `'none'` opts the job out of both alerts. If absent, the default is two days (`DEFAULT_STALE_AFTER_SECONDS`). A job that does not run once a day should declare it, as more than its lease plus two intervals.
- `JobData`: the type inferred from `jobDataSchema`.
- `jobsBlockSchema`: a record of job data keyed by the handle the generated TypeScript exports each job under. It is the shape of a module's `jobs:` block.
- `jobsSchema`: a strict object `{ jobs: jobsBlockSchema }`, the shape of `shared/rules/jobs.yaml`.

## Relationships
- The graph neighbors are `src/infrastructure/config/shared-rules/registry.ts`, `scripts/contracts/generate-shared-rule-schemas.ts`, `scripts/docs/module-descriptor.ts` and `tests/unit/infrastructure/config/ops-rules-schemas.test.ts`. The file itself shows none of their code or imports, so their links to this file are not described here.
- It imports only `zod`.

## Notes
- Both object schemas are strict, so an unknown key fails validation. The source comment reads an extra key as a typo, or as behaviour that belongs in code.
- Only relative imports are allowed in this file, per its header comment.
