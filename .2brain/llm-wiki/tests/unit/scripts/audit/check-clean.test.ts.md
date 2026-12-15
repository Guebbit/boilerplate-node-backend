---
source: tests/unit/scripts/audit/check-clean.test.ts
source_sha256: 71dd9076060cd93d380ea87b593402c03a0eacbb9016d300ccad89f1998970db
context_sha256: dd4508e844a4e74d2de19c944ddff21cb1812e19841b8f9581b406631ddef171
generated_at: 2026-12-14T14:04:44.342654+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/audit/check-clean.test.ts

## Purpose
Unit tests for `scripts/audit/check-clean.ts`, the tripwire that detects whether an audit run wrote anything outside its own report folder. Each case builds a real temporary git repo, so the git views the tripwire reads (status, refs, HEAD, stash, ignored files) are genuine rather than mocked.

## Key elements
- `RUN` — the run folder under test (`tmp/reports/audit-2026-01-01-0000/spec-drift`), relative to the repo root.
- `git(...args)` — runs git in the temp repo with a fixed identity and `gitEnvironment()`, output suppressed.
- `write(file, text)` — writes a file in the temp repo, creating its folder.
- `reportAfter(change)` — takes `snapshotRepo`, runs the change, takes another snapshot, and returns `diffSnapshots(before, after, RUN)` rows.
- `beforeEach` / `afterEach` — create a temp repo on `main` with one initial commit (`.gitignore` ignoring `tmp/`, `openapi.yaml`, `*.generated.ts`, `node_modules/`, plus one tracked text file), then delete it.

## Test coverage
- **Not flagged:** no change; a write inside the run folder; edits under another ignored folder (`node_modules`).
- **Flagged:**
  - Modified tracked file, new untracked file.
  - New branch (`refs/heads/sneaky`), new commit (row starts with `+ head:`), stash (row starts with `+ stash:`).
  - Rewritten gitignored outputs (`openapi.yaml`, and a `*.generated.ts` file under `src`).
  - A second edit to an already-dirty tracked file or to an untracked file.
  - A change inside a different run folder in the report root.
- `snapshotFile('run', '/be/slot-4')` differs from `snapshotFile('run', '/fe/slot-4')`, so repos sharing a directory name get separate snapshot files.

## Relationships
- `scripts/audit/check-clean.ts` — the module under test; the tests use its `snapshotRepo`, `diffSnapshots` and `snapshotFile` exports.
- `scripts/git-base.ts` — supplies `gitEnvironment()`, the environment used for the test's git calls.

## Notes
- Assertions mostly check that the joined rows contain a path or ref name, or that a row starts with a prefix like `+ head:` or `+ stash:`. They do not assert exact row formats.
- Gitignored generated files and the report root are tracked despite being ignored. Other ignored folders such as `node_modules` are not inspected.
- Repeat edits are detected even when the file was already dirty or untracked, so detection is not based on status alone.
