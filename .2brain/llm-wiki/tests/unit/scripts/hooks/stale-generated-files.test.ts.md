---
source: tests/unit/scripts/hooks/stale-generated-files.test.ts
source_sha256: 8f43167ecbf6f93782567f010ebcf588a44e99991efbf61464cf83d11d91ba3a
context_sha256: 045d69fc63b99c099539a619989c67000c69199d76e9ba2474453bafd4e59bd7
generated_at: 2026-12-14T09:27:57.518276+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/hooks/stale-generated-files.test.ts

## Purpose
Unit tests for `staleGeneratedFiles`, the pre-commit hook check that committed generated files are current. Each case builds a real temporary git repository and uses a stand-in `regenerate` function, so the check runs against real `git checkout-index` behavior rather than mocks.

## Key elements
- `FRESH`: the content the stand-in generator writes to `gen.txt` (`'fresh\n'`).
- `repo`: path of the throwaway repository for the current case. It is created in `beforeEach` (`git init`) and removed in `afterEach`.
- `git(...)`: runs git in the fixture repo with `gitEnvironment()`, so the surrounding hook environment doesn't leak in.
- `regenerate(tree)`: the stand-in generator. It writes a committed output (`gen.txt`) and a gitignored one (`ignored.txt`).
- `stageGenerated(content)`: writes `.gitignore` (ignoring `ignored.txt`) and `gen.txt` with the given content, then stages both.
- `check()`: calls `staleGeneratedFiles({ repo, regenerate, indexEnvironment: gitEnvironment() })`.

Test cases:
- A staged `gen.txt` that regeneration would change is reported as `['gen.txt']`.
- A current file gives `[]`.
- Staged content is judged, not a fresher working-tree copy.
- A generated file missing from the commit is reported.
- Gitignored output (`ignored.txt`) is never reported. The test's stated reason is that postinstall rebuilds it.
- The inspected repository is left untouched. `git diff --name-only` stays empty.
- A throwing `regenerate` propagates its error instead of passing.

## Relationships
- `scripts/hooks/stale-generated-files.ts`: the unit under test. The tests use its `staleGeneratedFiles` and its options `repo`, `regenerate` and `indexEnvironment`.
- `scripts/git-base.ts`: provides `gitEnvironment()`. It supplies the env for the fixture's git calls and is passed as `indexEnvironment` to the check.

## Notes
- The tests use real `git` via `execFileSync`, so `git` must be available on the test machine.
- Temp repos are created under the OS tmpdir with the prefix `stale-generated-test-`.
