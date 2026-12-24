---
source: tests/unit/scripts/hooks/stale-generated-files.test.ts
source_sha256: 6027041fcfd41ecf05b3651782bf2ac6648d3b1b439e94fb88502bbd68b4424f
context_sha256: 045d69fc63b99c099539a619989c67000c69199d76e9ba2474453bafd4e59bd7
generated_at: 2026-12-24T23:43:31.871659+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/hooks/stale-generated-files.test.ts

## Purpose
Unit tests for `staleGeneratedFiles`, the pre-commit hook check that verifies committed generated files are current. Each case builds a real throwaway git repository and uses a stand-in `regenerate` function, so the check runs through real `git checkout-index` rather than mocks.

## Key elements
- `FRESH` — the content the stand-in generator writes to `gen.txt` (`'fresh\n'`).
- `repo` — path of the temp repository for the current case. It is created in `beforeEach` with `git init` and removed in `afterEach`.
- `git(...)` — runs git in the fixture repo with `gitEnvironment()` as the env, so no hook environment leaks in.
- `regenerate(tree)` — the stand-in generator. It writes `gen.txt`, which is committed, and `ignored.txt`, which is gitignored.
- `stageGenerated(content)` — writes `.gitignore` (ignoring `ignored.txt`) and `gen.txt` with the given content, then stages both.
- `check()` — calls `staleGeneratedFiles({ repo, regenerate, indexEnvironment: gitEnvironment() })`.

Test cases:
- A stale staged file is reported (`['gen.txt']`).
- A current file gives `[]`.
- The staged content is judged, not a fresher working-tree copy.
- A generated file the commit lacks entirely is reported.
- The check leaves the repo untouched (`git diff --name-only` is empty).
- A throwing `regenerate` propagates (`'generator broke'`) rather than passing.

## Relationships
- Tests `staleGeneratedFiles` from `scripts/hooks/stale-generated-files.ts`. It uses the options `repo`, `regenerate` and `indexEnvironment`, and expects an array of stale file paths back.
- Imports `gitEnvironment` from `scripts/git-base.ts`. It is used both for the fixture's own git calls and as the `indexEnvironment` option.

## Notes
- The gitignored `ignored.txt` is written by the generator, but no test asserts on it. It only ensures ignored outputs don't affect results.
- The "does not touch the repository" test checks only `git diff --name-only`, which is the unstaged diff.
