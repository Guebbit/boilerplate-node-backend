---
source: scripts/mutation/mutate-scope.ts
source_sha256: 41a44419d635b3d418c3cc1407b98d3385edfef5975bea4a417104dfc1fe5c1a
context_sha256: e385ffef065e33daba29a0fe1a9e4dac43d1313a440a9951c67f3f8be078376f
generated_at: 2026-12-24T23:33:42.296223+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/mutation/mutate-scope.ts

## Purpose
Defines the Stryker mutation-testing scope by reading the `mutate` globs from `stryker.json` at call time. It does not keep a hand-copied module list, which drifts when modules are added. The file also provides the line counts used to size shards and a helper for narrowing a changed-file list to the files Stryker would mutate.

## Key elements
- `isMutable(file, patterns?)`: returns true if a repo-relative POSIX path matches at least one plain `mutate` glob and no `!`-prefixed glob. It matches with `minimatch`. `patterns` defaults to `stryker.json`'s `mutate`, and tests can pass their own.
- `mutableFiles()`: walks `src/` for `.ts` files, converts them to repo-relative POSIX paths, and keeps those that pass `isMutable`.
- `lineCount(file)`: counts non-blank lines in a file. It is an approximation of Stryker's mutable lines, used for shard sizing.
- `scopeWithLines()`: returns `{ file, lines }[]` for every mutable file, which is the shape `packIntoShards` expects.
- `changedMutable(changed, mutable)`: a pure set intersection of a diff's file list with the mutable list. It does no git or filesystem access.
- `mutatePatterns()` (private): reads and parses `stryker.json` on every call.

## Relationships
- Imports `REPO_ROOT` from `scripts/modules-on-disk.ts` to resolve `stryker.json` and `src/`.
- `scripts/mutation/run-diff.ts` uses it to decide which changed files Stryker would touch. `changedMutable` is documented as keeping its entrypoint a thin wrapper.
- `scripts/mutation/run-shards.ts` and `scripts/mutation/ci/cli.ts` are listed as graph neighbors. The file's own text points to `packIntoShards` as the consumer of `scopeWithLines()`.
- Covered by `tests/unit/scripts/mutation/mutate-scope.test.ts`. `tests/unit/scripts/mutation/ci/waves.test.ts` is also a graph neighbor.

## Notes
- Config is re-read on every call instead of cached, because this is a short-lived CLI.
- `mutableFiles()` only walks `src/`. A `mutate` glob pointing outside `src/` would never be listed.
- `changedMutable` relies on `mutableFiles()` being the scope. A file deleted on the branch is absent from the tree, so it drops out without a separate existence check.
- Matching uses `minimatch`, while Stryker uses its own pinned copy. The comments say the two agree on `stryker.json`'s current patterns.
