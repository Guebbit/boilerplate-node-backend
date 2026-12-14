---
source: tests/unit/scripts/audit/check-clean.test.ts
source_sha256: 71dd9076060cd93d380ea87b593402c03a0eacbb9016d300ccad89f1998970db
context_sha256: dd4508e844a4e74d2de19c944ddff21cb1812e19841b8f9581b406631ddef171
generated_at: 2026-12-14T09:19:27.575399+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/audit/check-clean.test.ts

## Purpose
Unit tests for `scripts/audit/check-clean.ts`, the tripwire that detects whether an audit run wrote anywhere outside its own report folder. Each case builds a real temporary git repo, so the git-derived views (status, refs, HEAD, stash, ignored files) are genuine rather than mocked.

## Key elements
- `RUN`: the run folder (`tmp/reports/audit-2026-01-01-0000/spec-drift`) that writes are allowed to land in.
- `git(...args)`: runs git in the temp repo with a fixed identity and `gitEnvironment()`, output silenced.
- `write(file, text)`: writes a repo-relative file, creating parent dirs.
- `reportAfter(change)`: takes `snapshotRepo`, runs `change`, takes a second snapshot, and returns `diffSnapshots(before, after, RUN)` rows.
- `beforeEach`/`afterEach`: create a temp repo with one commit (`a.txt`) and a `.gitignore` covering `tmp/`, `openapi.yaml`, `*.generated.ts`, `node_modules/`; remove it afterward.
- Test cases cover:
  - Not flagged: no change; writes inside the run folder; edits inside ignored `node_modules/`.
  - Flagged: modified tracked file; new untracked file; new branch (`refs/heads/sneaky`); new commit (row starts `+ head:`); stash (row starts `+ stash:`).
  - Flagged, gitignored generated outputs: rewritten `openapi.yaml` and a rewritten `*.generated.ts` file under `src/app/` in the temp repo.
  - Flagged, repeat edits: a second edit to an already-dirty tracked file or to an untracked file.
  - Flagged, other run folders: a change under another run folder in `tmp/reports`.
  - `snapshotFile('run', '/be/slot-4')` differs from `snapshotFile('run', '/fe/slot-4')`.

## Relationships
- `scripts/audit/check-clean.ts`: the unit under test; the tests use `snapshotRepo`, `diffSnapshots`, and `snapshotFile`.
- `scripts/git-base.ts`: provides `gitEnvironment()`, used as the env for every git call in the temp repo.

## Notes
- Detection of second edits and of ignored generated files (rather than only first-time changes) is asserted, so the snapshots must capture content, not just file presence or status.
- `tmp/` is gitignored, yet other run folders under `tmp/reports` are still expected to be flagged. In contrast, other ignored folders such as `node_modules/` are not inspected.
- Assertions mostly check that row text contains the path or a prefix like `+ head:` / `+ stash:`, not the full row format.
