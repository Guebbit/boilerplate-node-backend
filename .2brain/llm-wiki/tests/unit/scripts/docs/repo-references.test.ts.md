---
source: tests/unit/scripts/docs/repo-references.test.ts
source_sha256: 8c22d648753daa313ae7f589cd2b30434f8e3aab921c0854da77b293889475f9
context_sha256: 603bd9f54bc55b99bb75964910232fd016336b1d0142619e604e295ed4213c81
generated_at: 2026-12-14T14:11:20.604288+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/docs/repo-references.test.ts

## Purpose
Unit tests for `scripts/docs/repo-references.ts`, the module that builds the tracked-file set against which documentation references/citations are resolved. The tests cover three exports: `gitEnvironment` (cleaning git env vars), `trackedTargets` (which paths a citation can resolve to), and `allowed` (paths a clean checkout legitimately lacks).

## Key elements
- **`gitEnvironment` tests** – set `GIT_DIR`, `GIT_WORK_TREE` and `GIT_INDEX_FILE` (simulating a pre-commit hook), then assert the returned environment has all three removed. A second test asserts other variables (e.g. `PATH`) are unchanged.
- **`trackedTargets` tests** – each case builds a scratch git repo in an OS temp dir (`mkdtemp`, `git init`, create files, `git add .`; no commit needed because the index is what gets listed). Cases:
  - a tracked source file resolves;
  - a `.2brain` mirror page for a source file that no longer exists does **not** vouch for that missing source file;
  - a file removed from the working tree but not yet staged does **not** resolve.
- **`allowed` tests** – accepts paths under an allowlisted prefix and the prefix directory itself (a `tmp/reports` path), a directory on the way to an allowlisted prefix, and a generated file given by its trailing path segment. It refuses paths that are neither allowlisted nor on the way to one.
- **`run`** – `promisify(execFile)`, used for the non-blocking `git` calls in test setup.

## Relationships
- **`scripts/docs/repo-references.ts`** – the module under test; provides `allowed`, `gitEnvironment`, `resolves` and `trackedTargets`. `trackedTargets(root).targets` is passed to `resolves(...)`.
- **`tests/support/environment.ts`** – supplies `setProcessEnvironment` (imported via the `@tests/environment` alias), used to inject the fake hook `GIT_*` variables.
- **`scripts/git-base.ts`** – not imported by this file; no direct interaction is visible here.

## Notes
- The first line, `citation-fixture: …`, marks the `docs/…` strings in this file as checker inputs rather than real citations, so the reference checker should not flag them.
- Setup passes `gitEnvironment()` as `env` to its own `git` calls, so the scratch repo is created correctly even when the tests run inside a git hook.
- The `gitEnvironment` tests set env vars through `setProcessEnvironment`. The file does not restore them itself, so any cleanup presumably happens in that helper or in global test setup.
- The file uses the global `describe`/`it`/`expect` functions, with no imports for them.
