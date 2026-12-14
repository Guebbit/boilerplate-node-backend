---
source: scripts/mutation/mutate-scope.ts
generated_at: 2026-12-14T07:21:31.750814+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/mutation/mutate-scope.ts

## Purpose
Computes the Stryker mutation-testing scope by reading the `mutate` globs directly from `stryker.json`, rather than mirroring a hand-maintained module list that would drift as modules are added. It provides the list of mutable `.ts` files (with line counts for shard sizing) and helpers for checking whether specific files fall inside that scope.

## Key elements
- `isMutable(file, patterns?)`: returns true if a repo-root-relative, POSIX-separated path matches at least one include glob and no `!`-prefixed exclude glob, using `minimatch`. `patterns` defaults to `stryker.json`'s `mutate`, and a test can supply its own.
- `mutableFiles()`: walks `src/` recursively for `.ts` files, converts them to repo-relative POSIX paths, and filters them through `isMutable`.
- `lineCount(file)`: counts non-blank lines in a file, used as an approximation of mutable lines for shard sizing.
- `scopeWithLines()`: maps `mutableFiles()` to `{ file, lines }` entries, the shape `packIntoShards` expects.
- `changedMutable(changed, mutable)`: pure set intersection of a changed-file list with the mutable list. It does no git or filesystem access.
- `mutatePatterns()` (private) and `StrykerConfig` (private interface): read and parse `stryker.json` on every call. There is no caching, since this is a short-lived CLI.

## Relationships
- Imports `REPO_ROOT` from `scripts/modules-on-disk.ts` to resolve `stryker.json` and `src/`.
- `scripts/mutation/run-diff.ts` uses it for the changed-files diff: it has its own file list and needs to know which files Stryker would touch, and `changedMutable` keeps its entrypoint a thin wrapper.
- `scripts/mutation/run-shards.ts` and `scripts/mutation/ci/cli.ts` are neighbors in the dependency graph. The `{file, lines}` output of `scopeWithLines` matches what `packIntoShards` consumes for sharding.
- Covered by `tests/unit/scripts/mutation/mutate-scope.test.ts`. `tests/unit/scripts/mutation/ci/waves.test.ts` is also a graph neighbor.

## Notes
- `changedMutable` intersects against `mutableFiles()` instead of re-applying the globs to the diff. This avoids a second glob evaluation that could drift, and files deleted on the branch drop out automatically because they are no longer on disk.
- Only `src/` is walked, so scope is limited to `.ts` files under it even if `stryker.json` globs cover other paths.
- `minimatch` is used here, while Stryker uses its own pinned copy (10.x). The comments say the two agree on `stryker.json`'s patterns.
- Line counts are an approximation (non-blank lines), not Stryker's exact mutable-line count.
