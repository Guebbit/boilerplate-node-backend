---
source: scripts/hooks/check-generated-fresh.ts
source_sha256: 4922de2787bdc8d9380243cdbc2980c1a78c60584da08af58a2ef6b563781a6a
context_sha256: f97a7b15ef260807422ca3cbce872a2de8c13dd19958dcdd2f7accae98489ffa
generated_at: 2026-12-14T10:09:07.446187+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/hooks/check-generated-fresh.ts

## Purpose
Pre-commit check (`npm run check:generated`, run by `.husky/pre-commit`) that refuses a commit when committed generated files are stale. It only checks: it never stages files and never writes into the working tree. It covers whatever `regenerate` writes that isn't gitignored, such as the shared-rules schemas, the `*.generated.yaml` files under `shared/`, `docker/crontab`, tables in `docs/`, and, on a tier with the `observability` module, the alert-rule files.

## Key elements
- `regenerateIn(tree)`: symlinks this checkout's `node_modules` into the scratch tree, then runs `npx tsx scripts/regenerate-artifacts.ts --no-sync` with `cwd` set to that tree. It uses `gitEnvironment()` as the env and `stdio: 'pipe'`, so output is held back and shown only on failure. A non-zero exit throws.
- `stale`: the result of `staleGeneratedFiles({ repo: REPO_ROOT, regenerate: regenerateIn })`, the list of files a regeneration would change in what is being committed.
- Top-level flow: if `stale` is non-empty, it prints the count and file list to stderr, tells the user to run `npm run regenerate` and stage the files, and exits with code 1. Otherwise it logs that every committed generated file is current.

## Relationships
- `./stale-generated-files`: provides `staleGeneratedFiles`, the core that does the comparison. This script supplies the repo root and the regeneration callback (`regenerateIn`), which `staleGeneratedFiles` uses to regenerate in a scratch copy of the index.
- `../git-base`: provides `gitEnvironment()`, the environment used when spawning the regeneration.
- `../modules-on-disk`: provides `REPO_ROOT`, used as the repo to check and as the source of `node_modules` for the symlink.

## Notes
- The regeneration runs in a scratch copy of the index (the `tree` argument), not the working tree. The check therefore reflects what is being committed.
- `node_modules` is symlinked rather than copied. Dependencies resolve through the symlink as they would through a real directory.
- `--no-sync` skips the frontend sync during regeneration.
