---
source: scripts/hooks/check-generated-fresh.ts
source_sha256: 4922de2787bdc8d9380243cdbc2980c1a78c60584da08af58a2ef6b563781a6a
context_sha256: f97a7b15ef260807422ca3cbce872a2de8c13dd19958dcdd2f7accae98489ffa
generated_at: 2026-12-19T04:30:55.514257+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/hooks/check-generated-fresh.ts

## Purpose
A check-only script (`npm run check:generated`, run by `.husky/pre-commit`) that refuses a commit when committed generated files are stale. It never stages files and never writes into the working tree. It covers whatever `regenerate` writes that isn't gitignored: the shared-rules schemas, `shared/authorization-keys.generated.yaml`, the `shared/rules/*.generated.yaml` files (authorization-roles, frontend-links, cookies), `shared/scenarios/personas.generated.yaml`, `docker/crontab`, the tables inside `docs/`, and the alert-rule files on a tier that has the `observability` module.

## Key elements
- `regenerateIn(tree)`: links this checkout's `node_modules` into the scratch export of the index with a directory symlink. It then runs `npx tsx scripts/regenerate-artifacts.ts --no-sync` with `cwd` set to that tree. Output is piped and held back, and a non-zero exit throws.
- `stale`: the result of `staleGeneratedFiles({ repo: REPO_ROOT, regenerate: regenerateIn })`, i.e. the files a regeneration would change in what is being committed.
- Top-level flow: if `stale` is non-empty, it prints each file to stderr with the hint "Run `npm run regenerate` and stage them." and exits with code 1. Otherwise it logs that every committed generated file is current.

## Relationships
- `scripts/hooks/stale-generated-files.ts`: provides `staleGeneratedFiles`, which holds the core comparison logic. This script supplies the repo root and the `regenerate` callback.
- `scripts/git-base.ts`: provides `gitEnvironment()`, used as the `env` for the regeneration subprocess.
- `scripts/modules-on-disk.ts`: provides `REPO_ROOT`, used as the repo to check and as the source of `node_modules` for the symlink.

## Notes
- Regeneration runs with `--no-sync`, so the frontend is not synced.
- The check runs against a scratch copy of the index (the committed state), not the working tree.
- Dependencies are shared through the `node_modules` symlink rather than reinstalled.
- The regeneration script it launches inside the scratch tree is `scripts/regenerate-artifacts.ts`.
