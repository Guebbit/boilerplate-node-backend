---
source: scripts/git-base.ts
source_sha256: 804f89f5a899c60fddc48c62da21a4829616e1e326cabe580f119288a0b1386f
context_sha256: 48f4be3abae87c6c7060d0270bfff5d803273da86321474edcb2aceffad461fa
generated_at: 2026-12-14T07:19:33.022168+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/git-base.ts

## Purpose
Shared helpers for repo scripts that shell out to `git`. It provides a sanitized environment for nested `git` calls (so a hook's `GIT_*` variables can't redirect them) and a `mergeBase` resolver that picks the comparison base for "what would ship" diffs and checks.

## Key elements
- `gitEnvironment()` returns `process.env` with every variable starting with `GIT_` removed. Pass it as `env` to any `execFileSync('git', …)` whose `cwd` or `-C` is not `REPO_ROOT`. This strips:
  - git's local-env vars such as `GIT_DIR`, `GIT_WORK_TREE` and `GIT_INDEX_FILE`, which would override the `cwd`/`-C` and make git silently read the hook's own repo while still exiting 0.
  - `GIT_AUTHOR_*` and `GIT_COMMITTER_*`, which change the identity of whatever git writes.
  - `GIT_CONFIG_PARAMETERS`/`COUNT`/`KEY_<n>`/`VALUE_<n>`, which inject settings.
- `resolveRef(ref)` (private) runs `git merge-base HEAD <ref>` in `REPO_ROOT`. It returns the trimmed SHA, or `undefined` if git fails.
- `mergeBase(base, scriptName, resolve = resolveRef)` resolves the merge-base of HEAD and `base`:
  - If `base` resolves, it returns the SHA.
  - If `base` is an explicit value other than `origin/main` and doesn't resolve, it logs an error that suggests fetching with `fetch-depth: 0` or passing `--base=<ref>`, then calls `process.exit(2)`.
  - If the default `origin/main` doesn't resolve, it falls back to `origin/HEAD`.
  - If neither resolves, it logs a "skipping" message and returns `undefined`, so the caller skips the check.

## Relationships
- Imports `REPO_ROOT` from `scripts/modules-on-disk.ts`, and uses it as the `cwd` for the real `git merge-base` call.
- The neighbor scripts and tests listed in the graph (audit, docs, hooks, contracts, mutation, pairing and testing scripts, plus their unit tests) depend on this file, and are presumably the callers of `gitEnvironment` and `mergeBase`. The file itself doesn't show which of them use which export.

## Notes
- The `resolve` parameter exists so tests can inject a fake resolver instead of running real git.
- `mergeBase` returns `undefined` for "no usable origin", which is a skip signal, not an error. Only an explicit unresolvable `--base` is fatal.
- The doc comment says the frontend repo's `scripts/git-base.ts` carries an identical copy of `gitEnvironment`, so the two should be kept in sync.
