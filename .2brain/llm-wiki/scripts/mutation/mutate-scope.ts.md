---
source: scripts/mutation/mutate-scope.ts
generated_at: 2026-12-19T06:05:53.324512+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/mutation/mutate-scope.ts

## Purpose
Defines the Stryker mutation-testing scope by reading the `mutate` globs from `stryker.json` at call time. It does not keep a hand-copied module list. The file's header says a hand-maintained list drifted and left several modules unmeasured. The file also provides line counts for sizing shards and a way to intersect a diff with the scope.

## Key elements
- `isMutable(file, patterns?)` returns whether a repo-relative, POSIX-separated path is in scope. It uses gitignore-style matching with `minimatch`: the path must match at least one plain pattern and no `!`-prefixed pattern. `patterns` defaults to `stryker.json`'s `mutate`, and tests can pass their own.
- `mutableFiles()` walks `src/` recursively for `.ts` files and returns the ones `isMutable` accepts. Paths are repo-relative with `/` separators.
- `lineCount(file)` counts the non-blank lines in a file. It is an approximation used to size shards.
- `scopeWithLines()` returns `{ file, lines }[]` for every mutable file, which is the input `packIntoShards` expects.
- `changedMutable(changed, mutable)` is a pure set intersection of the changed files and the mutable files. It does no git or filesystem work.
- `mutatePatterns` is an internal helper that re-reads and parses `stryker.json` on every call.

## Relationships
- It imports `REPO_ROOT` from `scripts/modules-on-disk.ts` to resolve `stryker.json` and `src/`.
- `scripts/mutation/run-diff.ts` uses `isMutable` and `changedMutable` to limit a changed-files diff to what Stryker would mutate. The header names `run-diff.ts` as a caller, and the `changedMutable` comment says its entrypoint stays a thin wrapper around that function.
- `scripts/mutation/run-shards.ts` and `scripts/mutation/ci/cli.ts` are neighbors in the dependency graph. The sharding output (`scopeWithLines`) is shaped for `packIntoShards`. The file itself does not show how these two use it.
- `tests/unit/scripts/mutation/mutate-scope.test.ts` tests this file. `tests/unit/scripts/mutation/ci/waves.test.ts` is also a graph neighbor.

## Notes
- `minimatch` here is not the copy Stryker uses. The comments say Stryker pins its own 10.x copy, and the two read the same glob grammar. The comments also say `stryker.json`'s patterns match the same under either.
- `changedMutable` compares against the walked tree instead of re-applying globs to the diff. A file the diff names but the branch later deleted therefore drops out with no extra existence check.
- `mutableFiles()` only walks `src/`, so any `mutate` glob pointing outside `src/` is never returned.
- `lineCount` reads from disk and throws if the file is missing.
