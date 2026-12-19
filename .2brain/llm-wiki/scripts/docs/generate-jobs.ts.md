---
source: scripts/docs/generate-jobs.ts
source_sha256: dd8217a723505740c1e5c1f7df51e1fda7c4172d44f67cecbc4e29b8bcea332d
context_sha256: b452c94ca15866ce40b645037364dc5567d4c2d21950bcb6fef470ba446d23f1
generated_at: 2026-12-19T04:29:48.628164+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/docs/generate-jobs.ts

## Purpose
A CLI script (run as a step of `npm run regenerate`) that derives everything that depends on declared jobs from a single source: the `docker/crontab`, its Kubernetes copy `k8s/base/crontab`, and the jobs table in `docs/reference/ops.md`. Jobs are declared once and written to three places, so a hand-maintained schedule can't be missed and silently never run. With `--check` it reports drift instead of writing, which is what `npm run check:contracts` uses.

## Key elements
- `checkOnly`: set from `hasFlag('check')`. When true, nothing is written and drift produces a non-zero result.
- `jobs`: `[...appJobs, ...resolveJobs(enabledModules)]`. This holds the jobs no module owns, followed by each enabled module's jobs.
- `CRONTABS`: `['docker/crontab', 'k8s/base/crontab']`. The Kubernetes file is a copy rather than a reference because kustomize refuses files outside its own directory.
- `settle(relative, expected, current)`: compares expected and current content. If they match it returns 0. In check mode it logs an error that points to `npm run regenerate` and returns 1. Otherwise it writes the file, logs `✓ Generated …` and returns 0.
- `settleCrontab(relative)`: reads the crontab, using `''` if it doesn't exist. It then settles it against `renderCrontab(jobs)`.
- `main()`: settles both crontabs, then calls `applyMarkerBlocks` on `docs/reference/ops.md`. The block sits between `<!-- jobs:start -->` and `<!-- jobs:end -->` and holds `renderJobsTable(jobs)`. It returns 0 or 1.
- The module ends by running `main()` and setting `process.exitCode`. Errors go to `failScript`.

## Relationships
- `src/app/jobs.ts` exports `appJobs`, the app-level jobs.
- `src/kernel/registry.ts` provides `resolveJobs`, which collects the jobs declared by modules.
- `src/modules.ts` provides `enabledModules`, the modules whose jobs are collected.
- `scripts/docs/jobs-render.ts` provides `renderCrontab` and `renderJobsTable`, which turn the jobs into text.
- `scripts/docs/marker-block.ts` provides `applyMarkerBlocks`, which rewrites or checks the marked block in the ops doc.
- `scripts/modules-on-disk.ts` provides `REPO_ROOT`, used as `ROOT` for all paths.
- `scripts/cli.ts` provides `hasFlag`, which parses `--check`.
- `scripts/fail-script.ts` provides `failScript`, the top-level error handler.
- `scripts/contracts/build-bundles.ts` does not appear in this file's imports.

## Notes
- The exit code is the sum of per-file failures, collapsed to 0 or 1.
- Crontab content is the same for both files, because both are rendered from the same `jobs`.
- The code comments say `check:generated` also guards the crontab copies.
