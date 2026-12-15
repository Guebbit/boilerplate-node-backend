---
source: scripts/prune-stray-generated.ts
source_sha256: 2b353b12ba7ed5f322ec4601b1c4e25f6bb727b0900a2693f171c4478e0f0b13
context_sha256: 1d2ed74bb731a95a5b7c646d2d4781e0bdec14c1c843abd1ca2b53bc15cb85fb
generated_at: 2026-12-14T10:12:29.109644+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/prune-stray-generated.ts

## Purpose
Deletes gitignored `*.generated.ts` files that the current branch's generators would not write. A working slot that previously visited another branch keeps that branch's gitignored generated output, which then breaks `tsc`. This script cleans that leftover output. Tracked files are never touched.

## Key elements
- `pruneStrayGenerated(repoRoot)` (exported): finds stray candidates, keeps only those git reports as ignored, deletes them, and returns the removed repo-relative paths. Candidates are:
  - Any `*.generated.ts` (recursive) under a `src/modules/<name>/` folder that has no `module.ts`.
  - Any top-level `scenarios/*.generated.ts` not in `OWNED_SCENARIO_FILES`.
- `OWNED_SCENARIO_FILES` (internal): a set built from `SCENARIO_REGISTRY_FILES` plus `PERSONA_NAMES_FILE`. These are the scenario files the generators own and so are never pruned.

## Relationships
- `scripts/contracts/personas-assembly.ts`: supplies `PERSONA_NAMES_FILE`, an owned scenario file.
- `scripts/scaffold/scenario-registry.ts`: supplies `SCENARIO_REGISTRY_FILES`, the owned scenario files. Taking both lists from the generators' own path constants means a new generator can't be forgotten here.
- `scripts/regenerate-artifacts.ts`, `tests/unit/scripts/prune-stray-generated.test.ts` and `tests/unit/scripts/mutation/ci/waves.test.ts` are graph neighbors. Nothing in this file shows how they use it. The tests presumably exercise `pruneStrayGenerated`.

## Notes
- Ignored-ness is decided by `git check-ignore -- <candidates>` run in `repoRoot`. Exit code 1 means none are ignored and returns `[]`. Any other failure, such as git missing or not a repo (128), is rethrown.
- `GIT_*` environment variables are stripped from the git call. When run from a hook, this ensures `repoRoot` is the repository queried.
- `git check-ignore` skips tracked files (no `--no-index`), so tracked generated files are never in the result.
- After deleting files, any `src/modules/*` folder that has no `module.ts` and contains no files (checked recursively) is removed entirely. The comment says the graph steps refuse such a folder.
- Missing `src/modules` or `scenarios` directories are tolerated.
