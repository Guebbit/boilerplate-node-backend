---
source: scripts/mutation/mutate-scope.ts
source_sha256: 41a44419d635b3d418c3cc1407b98d3385edfef5975bea4a417104dfc1fe5c1a
context_sha256: e385ffef065e33daba29a0fe1a9e4dac43d1313a440a9951c67f3f8be078376f
generated_at: 2026-12-24T23:22:40.717460+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/mutation/mutate-scope.ts

## Purpose
Defines the Stryker mutation-testing scope by reading the `mutate` globs from `stryker.json` at call time, instead of keeping a hand-maintained module list. A hand-copied list drifts when modules are added, which is how several modules once went unmeasured. The file also supplies the per-file line counts used to size shards, and a pure helper for intersecting a diff with the scope.

## Key elements
- `isMutable(file, patterns?)` – Returns true if a repo-root-relative, POSIX-separated path matches at least one include pattern and no `!`-prefixed exclude pattern, using `minimatch`. `patterns` defaults to `stryker.json`'s `mutate`, and tests can pass their own.
- `mutableFiles()` – Walks `src/` for `.ts` files, converts them to repo-relative POSIX paths, and keeps those that pass `isMutable`.
- `lineCount(file)` – Counts the non-blank lines in a file. It approximates Stryker's notion of mutable lines and is used for shard sizing.
- `scopeWithLines()` – Returns `{ file, lines }[]` for every mutable file. This is the input format `packIntoShards` expects.
- `changedMutable(changed, mutable)` – A pure set intersection of the changed files and the mutable files. It does no git or filesystem access.
- `mutatePatterns` (internal) – Reads and parses `stryker.json` on every call, with no caching.

## Relationships
- Imports `REPO_ROOT` from `scripts/modules-on-disk.ts` to resolve `stryker.json` and `src/`.
- `scripts/mutation/run-diff.ts` uses it to restrict a changed-files diff to what Stryker would mutate. `changedMutable` is designed so that entrypoint stays a thin wrapper.
- `scripts/mutation/run-shards.ts` and `scripts/mutation/ci/cli.ts` are neighbors in the dependency graph. The source suggests the scope and line counts feed shard packing, but their exact calls are not visible here.
- `tests/unit/scripts/mutation/mutate-scope.test.ts` covers this module. `tests/unit/scripts/mutation/ci/waves.test.ts` is a related neighbor.

## Notes
- `changedMutable` intersects with `mutableFiles()` rather than re-applying the globs to the diff. This avoids a second glob evaluation that could drift from the first. A file the branch deleted drops out automatically because it is no longer in the tree.
- `minimatch` is used here, while Stryker uses its own pinned copy (10.x). The file's comments say the two match `stryker.json`'s patterns the same way.
- Only `.ts` files under `src/` are walked, so patterns that match files elsewhere are never considered by `mutableFiles()`.
- `stryker.json` is re-read on each call, which is acceptable because this is a short-lived CLI. `mutableFiles()` reads it once and passes the patterns to each `isMutable` call.
