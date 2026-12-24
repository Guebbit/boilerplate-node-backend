---
source: scripts/git-base.ts
source_sha256: 804f89f5a899c60fddc48c62da21a4829616e1e326cabe580f119288a0b1386f
context_sha256: ae62c39065815b0d754e0d397ad8bd9509a5f0585bfe5ac056cb1465088fec70
generated_at: 2026-12-24T04:18:28.111919+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/git-base.ts

## Purpose
Shared git helpers for repo scripts that compare the current work against a base ref. It supplies a sanitized environment for nested `git` calls and a `mergeBase` resolver that finds the common ancestor of `HEAD` and a base ref, so diffs cover only what would actually ship. It handles the case where the default `origin/main` is missing in a clone.

## Key elements
- `gitEnvironment()` returns `process.env` with every `GIT_*` variable removed.
  - This drops git's local env vars (`GIT_DIR`, `GIT_WORK_TREE`, `GIT_INDEX_FILE`, and so on), because a hook exports them and they override the `cwd`/`-C` a nested call was aimed with.
  - It also drops `GIT_AUTHOR_*`, `GIT_COMMITTER_*` and the `GIT_CONFIG_*` injection variables.
  - Callers should pass it as `env` to every `execFileSync('git', …)` whose `cwd` or `-C` is not `REPO_ROOT`.
- `resolveRef(ref)` (private) runs `git merge-base HEAD <ref>` in `REPO_ROOT`. It returns the trimmed SHA, or `undefined` if git fails.
- `mergeBase(base, scriptName, resolve = resolveRef)` resolves the merge-base SHA of `HEAD` and `base`.
  - If `base` resolves, it returns the SHA.
  - If `base` is not the default `'origin/main'`, it logs an error and calls `process.exit(2)`. An explicit base is never silently replaced.
  - If the default `origin/main` fails, it falls back to `origin/HEAD`.
  - If neither resolves, it logs a skip message and returns `undefined`, so the caller can skip the check.
  - The injectable `resolve` parameter lets tests stub git.

## Relationships
- Imports `REPO_ROOT` from `scripts/modules-on-disk.ts`, which is the `cwd` for the merge-base call.
- Neighbors are the scripts that call `mergeBase` or `gitEnvironment`. They include the audit, contracts, docs, hooks, mutation, pairing and testing scripts:
  - `scripts/audit/check-clean.ts`
  - `scripts/contracts/check-asyncapi-breaking.ts`
  - `scripts/docs/check-references.ts`
  - `scripts/docs/repo-references.ts`
  - `scripts/hooks/check-generated-fresh.ts`
  - `scripts/hooks/stale-generated-files.ts`
  - `scripts/mutation/run-diff.ts`
  - `scripts/pairing/linked-worktree.ts`
  - `scripts/testing/scratch-copy.ts`
- `tests/unit/scripts/git-base.test.ts` tests this file directly. The source comment says it names the documented minimum set of `GIT_*` variables. Other unit tests for the audit and docs scripts and for `stale-generated-files` also sit in the graph.

## Notes
- A source comment says the FE's `scripts/git-base.ts` carries an identical copy of `gitEnvironment`. Keep the two in sync.
- `resolveRef` does not use `gitEnvironment()`. It runs with `cwd: REPO_ROOT` and inherits `process.env`.
- `mergeBase` terminates the process with exit code 2 for an unresolvable explicit base. It does not throw.
- The CI hint in the error message is to fetch with `actions/checkout` and `fetch-depth: 0`, or to pass `--base=<ref>`.
