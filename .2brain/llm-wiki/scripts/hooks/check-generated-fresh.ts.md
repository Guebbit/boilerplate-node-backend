---
source: scripts/hooks/check-generated-fresh.ts
generated_at: 2026-12-14T07:19:43.872478+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/hooks/check-generated-fresh.ts

## Purpose
Pre-commit check (`npm run check:generated`, run by `.husky/pre-commit`) that refuses a commit when committed generated files are stale. It only checks: it never stages files and never writes into the working tree. It covers whatever `regenerate` writes that isn't gitignored: the shared-rules schemas, the `*.generated.yaml` files under `shared/`, `docker/crontab`, the tables in `docs/` and, on a tier with the `observability` module, the alert-rule files.

## Key elements
- `regenerateIn(tree)` — the `regenerate` callback handed to the core. It symlinks this checkout's `node_modules` into the scratch tree, then runs `npx tsx scripts/regenerate-artifacts.ts --no-sync` with `cwd: tree`. It uses `stdio: 'pipe'` so output is held back and shown only on failure. A non-zero exit throws.
- `stale` — the result of `staleGeneratedFiles({ repo: REPO_ROOT, regenerate: regenerateIn })`: the files a regeneration would change in what is being committed.
- Top-level script body — if `stale` is non-empty, it prints `[generated] N committed generated file(s) are stale in this commit:` followed by the file list and "Run `npm run regenerate` and stage them.", then exits with code 1. Otherwise it logs `[generated] every committed generated file is current.`

## Relationships
- `scripts/hooks/stale-generated-files.ts` — supplies `staleGeneratedFiles`, the core logic. This file only provides the regeneration step (`regenerateIn`) and reports the result.
- `scripts/git-base.ts` — supplies `gitEnvironment()`, used as the `env` for the regenerate subprocess.
- `scripts/modules-on-disk.ts` — supplies `REPO_ROOT`, used as the repo to check and as the source of the `node_modules` symlink.

## Notes
- Regeneration runs in a scratch copy of the index, so it checks what is being committed rather than the working tree. The `tree` parameter is documented as the scratch copy of the index.
- `--no-sync` skips the frontend sync.
- The script executes at import time, with no exported API. Run it directly as a `tsx` script.
- The scratch tree runs `scripts/regenerate-artifacts.ts`; the hook's rationale is documented in `docs/build/regenerating.md#the-pre-commit-hook`.
