---
source: scripts/prune-stray-generated.ts
source_sha256: 2b353b12ba7ed5f322ec4601b1c4e25f6bb727b0900a2693f171c4478e0f0b13
context_sha256: 1d2ed74bb731a95a5b7c646d2d4781e0bdec14c1c843abd1ca2b53bc15cb85fb
generated_at: 2026-12-14T07:23:02.277362+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/prune-stray-generated.ts

## Purpose
Removes gitignored `*.generated.ts` files that this tier's generators would not write. A working slot that previously visited another branch keeps that branch's gitignored generated output, which breaks `tsc`. This script cleans those leftovers. Tracked files are never touched.

## Key elements
- `pruneStrayGenerated(repoRoot)` — the only export. It returns the repo-relative paths removed.
  - **Candidates:**
    - Any `*.generated.ts` (searched recursively) under a `src/modules/<name>/` folder that has no `module.ts`.
    - Any top-level `scenarios/*.generated.ts` that no generator owns.
  - **Filtering:** It runs `git check-ignore` on the candidates, so only ignored paths are deleted. Without `--no-index`, check-ignore skips tracked files, which is why they are safe.
  - **Deletion:** It removes the ignored files. It then removes any module folder that has no `module.ts` and contains no files at all.
- `OWNED_SCENARIO_FILES` — a set of `scenarios/` files that are exempt from pruning. It is built from `SCENARIO_REGISTRY_FILES` plus `PERSONA_NAMES_FILE`, so a new generator's path constant is picked up automatically.

## Relationships
- `scripts/contracts/personas-assembly.ts` — provides `PERSONA_NAMES_FILE`, which is treated as an owned scenario file.
- `scripts/scaffold/scenario-registry.ts` — provides `SCENARIO_REGISTRY_FILES`, also treated as owned.
- `tests/unit/scripts/prune-stray-generated.test.ts` — unit tests for this module.
- `scripts/regenerate-artifacts.ts` and `tests/unit/scripts/mutation/ci/waves.test.ts` are graph neighbors. The file itself does not show how they interact with it.

## Notes
- `git check-ignore` exiting with status 1 means nothing is ignored, and the script returns no matches. Any other failure, such as git missing or the path not being a repo (exit 128), is rethrown.
- `GIT_*` environment variables are stripped before calling git. Hooks set them, and leaving them in would make git act on a different repository than `repoRoot`.
- A module folder with a `module.ts` is never pruned, whatever it contains.
- Empty module folders are removed because the graph steps refuse a folder that is not a real module.
