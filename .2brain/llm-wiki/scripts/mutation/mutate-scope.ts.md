---
source: scripts/mutation/mutate-scope.ts
generated_at: 2026-12-19T04:31:47.819534+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/mutation/mutate-scope.ts

## Purpose
Computes the Stryker mutation-testing scope by reading the `mutate` globs from `stryker.json` at call time, instead of keeping a hand-maintained module list. The scope can't drift from `stryker.json`, which is how several modules once went unmeasured. It also supplies the per-file line counts used to size shards.

## Key elements
- `isMutable(file, patterns?)`: returns true if a repo-root-relative POSIX path matches at least one include glob and no `!`-prefixed exclude glob. `patterns` defaults to `stryker.json`'s `mutate`, and tests can pass their own. Matching uses `minimatch`.
- `mutableFiles()`: walks `src/` recursively for `.ts` files, converts them to repo-relative POSIX paths, and keeps those that pass `isMutable`.
- `lineCount(file)`: counts non-blank lines in a file. It is an approximation of Stryker's notion of mutable lines, used for shard sizing.
- `scopeWithLines()`: maps `mutableFiles()` to `{ file, lines }` entries, the shape `packIntoShards` expects.
- `changedMutable(changed, mutable)`: a pure set intersection of a diff's changed files with the mutable list. It does no git or filesystem work.
- `mutatePatterns` (private): reads and parses `stryker.json` on every call. There is no caching.

## Relationships
- Imports `REPO_ROOT` from `scripts/modules-on-disk.ts` to locate `stryker.json` and `src/`.
- `scripts/mutation/run-diff.ts` uses `isMutable` and `changedMutable` to narrow a changed-files diff to the files Stryker would touch. The doc comments say `run-diff`'s entrypoint is a thin wrapper around `changedMutable`.
- `scripts/mutation/run-shards.ts` and `scripts/mutation/ci/cli.ts` are listed as graph neighbors. The shard-sizing helpers (`scopeWithLines`, `lineCount`) are written for `packIntoShards`.
- `tests/unit/scripts/mutation/mutate-scope.test.ts` tests this module. The `patterns` parameter on `isMutable` exists so tests can supply their own.
- `tests/unit/scripts/mutation/ci/waves.test.ts` is a graph neighbor.

## Notes
- `changedMutable` deliberately intersects with the walked file list (`mutableFiles()`) instead of re-applying the globs to the diff. This keeps a single glob evaluation, and a file the branch later deleted drops out without an existence check.
- Only `src/` is walked, and only `.ts` files are considered. Everything else must come from `stryker.json` patterns plus this walk.
- Stryker matches with its own pinned `minimatch` (10.x). The file asserts both versions agree on `stryker.json`'s patterns.
- Paths passed to `isMutable` must be repo-root-relative with POSIX separators.
