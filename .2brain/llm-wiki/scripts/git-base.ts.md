---
source: scripts/git-base.ts
source_sha256: 804f89f5a899c60fddc48c62da21a4829616e1e326cabe580f119288a0b1386f
context_sha256: ae62c39065815b0d754e0d397ad8bd9509a5f0585bfe5ac056cb1465088fec70
generated_at: 2026-12-24T23:32:56.636212+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/git-base.ts

## Purpose

Shared git helpers for repo scripts that need to compare the working tree against a base ref. It provides a sanitized environment for nested `git` calls and a `mergeBase` resolver. The resolver gives a consistent fallback and failure policy when `origin/main` is missing. A comment says the FE's `scripts/git-base.ts` carries an identical copy of `gitEnvironment`.

## Key elements

- **`gitEnvironment()`**: returns a copy of `process.env` with every variable starting with `GIT_` removed. This strips git's local env vars (`GIT_DIR`, `GIT_WORK_TREE`, `GIT_INDEX_FILE`, …), the `GIT_AUTHOR_*` and `GIT_COMMITTER_*` identity variables, and the `GIT_CONFIG_*` injection variables. The doc comment says to pass it as `env` to every `execFileSync('git', …)` whose `cwd` or `-C` is not `REPO_ROOT` itself.
- **`resolveRef(ref)`** (private): runs `git merge-base HEAD <ref>` with `cwd: REPO_ROOT`. It returns the trimmed SHA, or `undefined` if git throws.
- **`mergeBase(base, scriptName, resolve = resolveRef)`**: resolves the merge-base of HEAD and `base`.
  - If `base` resolves, it returns the SHA.
  - If `base` is not the default `'origin/main'`, it prints an error that suggests fetching with `fetch-depth: 0` or passing `--base=<ref>`, then calls `process.exit(2)`.
  - If the default `origin/main` fails, it tries `origin/HEAD`.
  - If neither resolves, it logs a "skipping" message and returns `undefined`, so the caller can skip the check.
  - The `resolve` parameter exists so tests can inject a fake resolver.

## Relationships

- Imports `REPO_ROOT` from `scripts/modules-on-disk.ts` and uses it as the `cwd` for merge-base lookups.
- The neighbor scripts are likely consumers of `mergeBase` and `gitEnvironment`. This covers the audit, contracts, docs, hooks, mutation, pairing and testing scripts, plus `modules-on-disk.ts`. The file itself shows only the `modules-on-disk.ts` import.
- `tests/unit/scripts/git-base.test.ts` is the direct unit test. Per the source comment, it names the documented minimum set of `GIT_*` variables that `gitEnvironment` must drop. The other listed tests cover neighboring scripts, such as check-clean, repo-references and stale-generated-files.

## Notes

- `mergeBase` returns `undefined` only for the default base when no origin-shaped ref resolves. Callers must handle it by skipping the check, not failing.
- An explicit `--base` is never silently replaced by `origin/HEAD`. It exits with code 2 instead.
- `resolveRef` calls git without `gitEnvironment()`. This is safe because its `cwd` is `REPO_ROOT`, the case the doc comment exempts.
- Without the `GIT_*` stripping, a nested git call made from inside a hook could read the hook's own repo and still exit 0, because the hook's exported `GIT_DIR` and similar variables override `cwd` and `-C`.
