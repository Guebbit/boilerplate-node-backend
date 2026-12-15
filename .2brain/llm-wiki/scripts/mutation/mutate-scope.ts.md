---
source: scripts/mutation/mutate-scope.ts
generated_at: 2026-12-14T10:10:37.059335+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/mutation/mutate-scope.ts

## Purpose

Defines the Stryker "mutate scope" for the repo's mutation-testing scripts. It reads the `mutate` globs straight from `stryker.json` (rather than keeping a hand-copied module list that can drift) and exposes helpers to list every mutable `.ts` file under `src/`, size them by line count, and check whether a given path falls inside the scope.

## Key elements

- `isMutable(file, patterns?)` — true if a repo-root-relative POSIX path matches at least one include glob and no `!`-prefixed exclude glob, using `minimatch`. `patterns` defaults to `stryker.json`'s `mutate`; tests can pass their own.
- `mutableFiles()` — recursively walks `src/` for `.ts` files, converts them to repo-relative POSIX paths, and keeps those for which `isMutable` is true.
- `lineCount(file)` — number of non-blank lines in a file. Used as an approximation of Stryker's mutable lines for sizing shards.
- `scopeWithLines()` — `mutableFiles()` mapped to `{ file, lines }`, the shape `packIntoShards` expects.
- `changedMutable(changed, mutable)` — pure set intersection of a changed-file list with the mutable list. It does no git or filesystem access.
- `mutatePatterns` (internal) — reads and parses `stryker.json` on every call. The file calls this acceptable because it is a short-lived CLI.

## Relationships

- Imports `REPO_ROOT` from `scripts/modules-on-disk.ts` to locate `stryker.json` and `src/`.
- `scripts/mutation/run-diff.ts` uses `isMutable` and/or `changedMutable` to narrow a changed-files diff to files Stryker would touch. The docs say `run-diff.ts`'s entrypoint is meant to stay a thin wrapper around `changedMutable`.
- `scripts/mutation/run-shards.ts` and `scripts/mutation/ci/cli.ts` are neighbors in the graph. The source says `scopeWithLines` feeds `packIntoShards`, so shard sizing is the likely consumer. The file itself doesn't show which neighbor calls what.
- `tests/unit/scripts/mutation/mutate-scope.test.ts` covers this module directly. The `patterns` parameter of `isMutable` exists so tests can supply their own globs.
- `tests/unit/scripts/mutation/ci/waves.test.ts` is also a graph neighbor.

## Notes

- Scope is only ever read from `stryker.json`. The module's stated reason is that a mirrored list once let several modules (`src/infrastructure`, `src/kernel`, `webhooks`, `api-keys`, `antibot`) go unmeasured for a month.
- Matching uses `minimatch` here, while Stryker uses its own pinned 10.x copy. The source says both read the same glob grammar and that `stryker.json`'s patterns match the same under either.
- `changedMutable` intersects with `mutableFiles()` instead of re-applying globs to the diff. This means files deleted on the branch drop out automatically, with no existence check.
- Only `src/` is walked, and only `.ts` files are considered. A pattern in `stryker.json` that matches something elsewhere would not appear in `mutableFiles()`.
- Paths must be repo-root-relative and POSIX-separated. `mutableFiles()` normalizes `path.sep` to `/` itself, but callers of `isMutable` must do this themselves.
- `lineCount` counts non-blank lines, so comments count. It is a sizing heuristic, not an exact Stryker figure.
