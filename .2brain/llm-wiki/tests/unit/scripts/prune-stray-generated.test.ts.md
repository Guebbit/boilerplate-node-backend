---
source: tests/unit/scripts/prune-stray-generated.test.ts
generated_at: 2026-12-14T09:31:04.982223+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/prune-stray-generated.test.ts

## Purpose
Unit tests for `pruneStrayGenerated`, which deletes stray git-ignored `*.generated.ts` files while preserving files that are tracked, owned by a generator, or not generated. The tests run against a throwaway git repo created in the OS temp directory.

## Key elements
- `describe('pruneStrayGenerated')` – the only suite. Its `beforeEach` builds a scratch repo and its `afterEach` deletes it.
- `cleanEnvironment` – a copy of `process.env` with every `GIT_*` variable removed. Without this, git commands inside the scratch repo could act on the real repo when the test runs under a git hook.
- `touch(file)` – creates a one-byte file (and any parent directories) under the scratch root.
- `beforeEach` fixture – runs `git init`, writes a `.gitignore` containing `*.generated.ts`, then creates files inside the scratch repo only (none of these paths exist in the real codebase):
  - Ignored strays: three `*.generated.ts` files, one under a `ghost` module directory, one under `scenarios/`, and one in a nested module's `domain` subdirectory.
  - Kept: a non-generated file in the `ghost` module directory, a `module.ts` and a `jobs.generated.ts` in a `real` module directory, a `scenarios.generated.ts` and a non-generated file in `scenarios/`.
  - Force-added to git: a `tracked.generated.ts` in the `ghost` module directory.
- Test 1, "removes ignored strays and keeps owned, tracked and non-generated files":
  - The sorted return value must be exactly the three strays.
  - The emptied nested module directory must be gone.
  - Every kept file must still exist, including the tracked generated file.
- Test 2, "keeps every file the generators write":
  - It creates every path in `SCENARIO_REGISTRY_FILES` plus `PERSONA_NAMES_FILE`.
  - It asserts that none of those paths appear in the prune result and that all of them still exist.

## Relationships
- `scripts/prune-stray-generated.ts` – the module under test. The tests call `pruneStrayGenerated(root)` and use its returned list of removed paths.
- `scripts/scaffold/scenario-registry.ts` – supplies `SCENARIO_REGISTRY_FILES`, the scenario-registry files the generators write.
- `scripts/contracts/personas-assembly.ts` – supplies `PERSONA_NAMES_FILE`, another generator-owned output.

## Notes
- Test 2 imports the real generator output paths, so a generated file added to those lists is protected from pruning, and the test fails if one is not.
- From the fixture, the `jobs.generated.ts` in the `real` module directory is kept because that directory has a `module.ts`, and `scenarios.generated.ts` in `scenarios/` is kept as an owned file. The test file does not show the exact ownership rule.
- The scratch repo lives in `os.tmpdir()` (`mkdtempSync` with the prefix `prune-`) and is removed after each test.
- Global `describe`/`it`/`expect` are used without imports, so the test runner must provide them as globals.
