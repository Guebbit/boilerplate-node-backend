---
source: tests/unit/scripts/prune-stray-generated.test.ts
source_sha256: c5dff5f21bad4bf6a92895187569a25b13a360daa8166e9553aeab0e1b322499
context_sha256: 082f2f6feb8b6ac1be65c0fc9c0c50c5ba9bd06d449bcf923a2300580cd3d50b
generated_at: 2026-12-14T14:16:22.400146+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/prune-stray-generated.test.ts

## Purpose
Unit tests for `pruneStrayGenerated`, the script that deletes stray `*.generated.ts` files. The tests build a throwaway git repository in the OS temp directory and check which files get removed and which are kept.

## Key elements
- **`describe('pruneStrayGenerated')`** is the single suite. It uses a scratch `root` directory created with `mkdtempSync` in `beforeEach` and removed in `afterEach`.
- **`cleanEnvironment`** is `process.env` with every `GIT_*` variable removed. It is passed to the `git` calls so that, when the tests run inside a git hook, they act on the scratch repo and not the real one.
- **`touch(file)`** creates a file, with parent directories, under the scratch root.
- **`beforeEach` fixture:**
  - It runs `git init` and writes a `.gitignore` containing `*.generated.ts`.
  - It creates ignored generated files in a module directory with no `module.ts` (`ghost`), in a nested module directory (`nested/domain`), and in the `scenarios` directory.
  - It creates a non-generated file next to the ghost module's generated files.
  - It creates a module directory that has a `module.ts` and an adjacent generated file.
  - It creates a generated file and a non-generated file in `scenarios`.
  - It force-adds one generated file in the ghost module to git so that it is tracked.
- **Test 1, "removes ignored strays…":**
  - It expects `pruneStrayGenerated(root)` to return the sorted relative paths of three files: one in `scenarios`, one in the ghost module, and one in the nested module.
  - It expects the emptied `src/modules/nested` directory to be gone.
  - It expects the tracked file, the non-generated files, the generated file next to a `module.ts`, and the generated file in `scenarios` to survive.
- **Test 2, "keeps every file the generators write":**
  - It creates every path in `SCENARIO_REGISTRY_FILES` and `PERSONA_NAMES_FILE`.
  - It asserts that none of them are pruned and all still exist afterwards.

## Relationships
- **`scripts/prune-stray-generated.ts`** is the unit under test. The tests call its `pruneStrayGenerated(root)`, which takes a root path and returns the removed relative paths.
- **`scripts/scaffold/scenario-registry.ts`** supplies `SCENARIO_REGISTRY_FILES`, the files the scenario generator owns.
- **`scripts/contracts/personas-assembly.ts`** supplies `PERSONA_NAMES_FILE`, the file the persona assembly generates.
- The second test uses these two imports so that the prune script cannot delete anything the generators write.

## Notes
- The fixture implies the following rules, based on what the tests expect to be kept or removed:
  - A generated file is kept if it is git-tracked.
  - A generated file in a module directory that has a `module.ts` is kept.
  - The generated file in `scenarios` that the fixture places beside the stray one is kept.
  - A generated file in a directory with no `module.ts` is removed, and so is its parent directory if that becomes empty.
- Stripping `GIT_*` from the environment matters when the suite runs under a git hook, such as a pre-commit hook. Otherwise `git init` and `git add` would run against the real repo.
