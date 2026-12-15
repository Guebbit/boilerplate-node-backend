---
source: tests/unit/scripts/hooks/stale-generated-files.test.ts
source_sha256: 8f43167ecbf6f93782567f010ebcf588a44e99991efbf61464cf83d11d91ba3a
context_sha256: 045d69fc63b99c099539a619989c67000c69199d76e9ba2474453bafd4e59bd7
generated_at: 2026-12-14T14:13:26.896994+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/hooks/stale-generated-files.test.ts

## Purpose
Unit tests for `staleGeneratedFiles` from `scripts/hooks/stale-generated-files.ts`, the pre-commit hook check that committed generated files are current. Each case builds a real throwaway git repository and injects a stand-in `regenerate` function, so the check runs against real `git checkout-index` behavior rather than mocks.

## Key elements
- `FRESH`: the content (`'fresh\n'`) the stand-in generator writes as its committed output.
- `repo`: path of the temp repository for the current case. `beforeEach` creates it with `mkdtempSync` and `git init`, and `afterEach` removes it.
- `git(...)`: runs git in the fixture repo with `gitEnvironment()`, so hook-related git environment variables don't leak in.
- `regenerate(tree)`: stand-in generator. It writes one committed-style output and one gitignored output into the given tree. Both are fixture files created inside the temp repository.
- `stageGenerated(content)`: writes a `.gitignore` covering the gitignored output, writes the committed output with the given content, then stages both.
- `check()`: calls `staleGeneratedFiles({ repo, regenerate, indexEnvironment: gitEnvironment() })`.

Test cases:
- Names the committed output when the staged content differs from what regeneration produces.
- Returns `[]` when the staged content is current.
- Judges the staged (index) content, not a fresher working-tree copy.
- Names a generated file that is not in the commit at all.
- Ignores gitignored outputs (never reported as stale).
- Leaves the inspected repository untouched (`git diff --name-only` is empty).
- Propagates an error thrown by `regenerate` rather than passing.

## Relationships
- Imports `staleGeneratedFiles` from `scripts/hooks/stale-generated-files.ts`, the unit under test. It receives `repo`, `regenerate` and `indexEnvironment` options and returns a list of stale file names.
- Imports `gitEnvironment` from `scripts/git-base.ts`. The tests use it both for their own git calls and for the `indexEnvironment` option.

## Notes
- Tests rely on the `git` CLI being available, and on globals (`describe`, `it`, `expect`, `beforeEach`, `afterEach`) from the test runner rather than imports.
- The generated file names used in the tests are fixtures created inside each temp repository, not files in this codebase.
- The "does not touch the repository" test only checks that `git diff --name-only` is empty.
