---
source: tests/unit/scripts/prune-stray-generated.test.ts
source_sha256: c5dff5f21bad4bf6a92895187569a25b13a360daa8166e9553aeab0e1b322499
context_sha256: 082f2f6feb8b6ac1be65c0fc9c0c50c5ba9bd06d449bcf923a2300580cd3d50b
generated_at: 2026-12-24T23:44:15.132667+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/prune-stray-generated.test.ts

## Purpose
Unit tests for `pruneStrayGenerated`, the script that deletes stray git-ignored `*.generated.ts` files. The tests build a throwaway git repo in the OS temp directory and check that only orphaned, ignored generated files are removed. Files owned by generators, tracked files and non-generated files are meant to survive.

## Key elements
- **`cleanEnvironment`**: a copy of `process.env` with every `GIT_*` variable removed. It is passed to the `git` calls so they act on the scratch repo and not the real one when the tests run inside a git hook.
- **`touch(file)`**: creates a file, with parent directories, under the scratch root and writes `'x'` to it.
- **`beforeEach`**: creates a temp dir, runs `git init`, and writes a `.gitignore` containing `*.generated.ts`. It then seeds a set of fixture files in the scratch repo (none of them exist in the real repository):
  - ignored generated files in a `ghost` module directory that has no `module.ts`, in a `nested/domain` directory, and in a top-level `scenarios` directory
  - a non-generated file next to the ghost one, and another in `scenarios`
  - a `real` module directory containing a `module.ts` and a `jobs.generated.ts`
  - a `scenarios/scenarios.generated.ts` file
  - a generated file in the `ghost` directory that is force-added with `git add -f`, so it is tracked
- **`afterEach`**: removes the temp dir.
- **Test "removes ignored strays and keeps owned, tracked and non-generated files"**:
  - It expects the sorted return value to be exactly the three ignored, unowned generated files: the `ghost` module one, the `nested/domain` one and the `scenarios` one.
  - The now-empty `nested` module directory must be gone.
  - The tracked file, the non-generated files, the generated file in the `real` module directory and `scenarios/scenarios.generated.ts` must still exist.
- **Test "keeps every file the generators write"**: it creates every path in `SCENARIO_REGISTRY_FILES` plus `PERSONA_NAMES_FILE`. After pruning, none of those paths may appear in the returned list, and all of them must still exist on disk.

## Relationships
- **`scripts/prune-stray-generated.ts`**: the unit under test. The tests call `pruneStrayGenerated(root)` and check its return value (a list of removed relative paths) and the resulting filesystem state.
- **`scripts/scaffold/scenario-registry.ts`**: supplies `SCENARIO_REGISTRY_FILES`, the scenario registry files the generators write.
- **`scripts/contracts/personas-assembly.ts`**: supplies `PERSONA_NAMES_FILE`, a generator-written file.
- The second test uses these two constants so the pruner's "owned" list stays in sync with what the generators actually write.

## Notes
- The rules the tests show:
  - A generated file in a module directory that has a `module.ts` is kept.
  - A fixture `scenarios/scenarios.generated.ts` file is kept.
  - Git-tracked files are kept even though they match the ignore pattern.
  - Other generated files that are ignored and not owned are pruned, including the one in the top-level `scenarios` directory.
  - Directories left empty by pruning are removed.
- Stripping `GIT_*` from the environment is deliberate. Without it, the `git init` and `git add` calls could target the real repository when the tests run under a git hook.
