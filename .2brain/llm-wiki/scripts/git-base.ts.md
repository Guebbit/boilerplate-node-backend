---
source: scripts/git-base.ts
source_sha256: 804f89f5a899c60fddc48c62da21a4829616e1e326cabe580f119288a0b1386f
context_sha256: 48f4be3abae87c6c7060d0270bfff5d803273da86321474edcb2aceffad461fa
generated_at: 2026-12-14T10:08:57.331509+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/git-base.ts

## Purpose

Shared git helpers for repo scripts and hooks. It provides a sanitized environment for nested `git` calls, and a merge-base resolver, so diff-based checks compare against what would actually ship. The file notes that the FE repo's `scripts/git-base.ts` carries an identical copy of `gitEnvironment`.

## Key elements

- `gitEnvironment()`: returns `process.env` with every `GIT_*` variable removed. Hooks export variables such as `GIT_DIR`, `GIT_WORK_TREE` and `GIT_INDEX_FILE`, which override the `cwd`/`-C` of a nested call. That call would then silently read the hook's own repo and still exit 0. `GIT_AUTHOR_*`, `GIT_COMMITTER_*` and `GIT_CONFIG_*` variables are also stripped, because they alter identity or inject settings.
- `resolveRef(ref)`: private. Runs `git merge-base HEAD <ref>` in `REPO_ROOT` and returns the trimmed SHA, or `undefined` if git fails.
- `mergeBase(base, scriptName, resolve = resolveRef)`: resolves the merge-base of HEAD and `base`.
  - If `base` resolves, it returns the SHA.
  - If `base` is an explicit non-default ref and doesn't resolve, it logs an error that suggests fetching with `fetch-depth: 0` or passing `--base=<ref>`, then calls `process.exit(2)`.
  - If the default `origin/main` doesn't resolve, it falls back to `origin/HEAD`.
  - If neither resolves, it logs a "skipping" message and returns `undefined`, which tells the caller to skip the check.
  - The `resolve` parameter exists so tests can inject a fake resolver.

## Relationships

- Imports `REPO_ROOT` from `scripts/modules-on-disk.ts`, and uses it as the `cwd` for merge-base lookups.
- The neighbor scripts are the likely consumers. They include audit, docs, hooks, mutation, pairing and testing scripts such as `check-clean.ts`, `tier-parity.ts`, `check-references.ts`, `check-generated-fresh.ts` and `run-diff.ts`. The visible content does not show which of them use `mergeBase` and which use `gitEnvironment`.
- The unit tests for `check-clean`, `tier-parity`, `code-citations` and `repo-references` sit in the same graph. The file's doc comment says a unit test names the documented minimum set of stripped variables.

## Notes

- Pass `gitEnvironment()` as `env` to every `execFileSync('git', …)` whose `cwd` or `-C` is not `REPO_ROOT` itself. `resolveRef` doesn't need it because it runs in `REPO_ROOT`.
- `mergeBase` terminates the process on an unresolvable explicit base, and returns `undefined` only for the default-base case. Callers must handle `undefined` as "skip".
