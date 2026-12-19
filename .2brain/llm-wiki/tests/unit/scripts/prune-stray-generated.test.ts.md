---
source: tests/unit/scripts/prune-stray-generated.test.ts
generated_at: 2026-12-19T04:50:18.604910+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/prune-stray-generated.test.ts

## Purpose
Unit tests for `pruneStrayGenerated` from `scripts/prune-stray-generated.ts`. Each test builds a throwaway git repo in the OS temp dir and checks that git-ignored `*.generated.ts` files left over from removed modules or scenarios are deleted, while generator-owned, tracked and non-generated files survive.

## Key elements
- **`cleanEnvironment`**: a copy of `process.env` with every `GIT_*` variable removed. It is passed to the `git` calls so the scratch repo's commands can't act on the real repo when the tests run inside a git hook.
- **`touch(file)`**: creates a file (and any parent directories) with content `'x'` under the scratch root.
- **`beforeEach`**: makes a temp dir, runs `git init`, and writes a `.gitignore` containing `*.generated.ts`. It then seeds fixtures inside the scratch repo (none of these paths exist in the real repository):
  - Three strays: a generated file under a module directory with no `module.ts` (`ghost`), a generated file directly under `scenarios/`, and a generated file in a nested module's subdirectory.
  - Files that must survive: a non-generated sibling in the ghost module, a module directory (`real`) containing `module.ts` plus its own `jobs.generated.ts`, a `scenarios/scenarios.generated.ts`, and a non-generated `scenarios/other.ts`.
  - A force-added (`git add -f`) tracked generated file in the ghost module.
- **`afterEach`**: removes the temp dir.
- **Test "removes ignored strays…"**: checks that the returned list (sorted) is exactly the three strays. It also checks that the emptied `nested` module directory is gone and that the tracked, non-generated and owned files remain.
- **Test "keeps every file the generators write"**: creates every path in `SCENARIO_REGISTRY_FILES` plus `PERSONA_NAMES_FILE`. It asserts that none appear in the prune result and that all still exist on disk.

## Relationships
- `scripts/prune-stray-generated.ts`: the unit under test. The tests call `pruneStrayGenerated(root)` with the scratch repo path and use the returned list of removed paths.
- `scripts/scaffold/scenario-registry.ts`: provides `SCENARIO_REGISTRY_FILES`, the generated scenario registry files that must never be pruned.
- `scripts/contracts/personas-assembly.ts`: provides `PERSONA_NAMES_FILE`, the persona names file that must never be pruned.

## Notes
- The second test guards against drift. If a generator starts writing a file the pruner doesn't know it owns, the test fails because it iterates the generators' exported file lists instead of hardcoded paths.
- The first test fixes the ownership rules the fixtures imply:
  - A module directory containing `module.ts` keeps its generated files.
  - The scratch `scenarios/scenarios.generated.ts` is kept.
  - Tracked files are kept even though they match the ignore pattern.
  - Emptied parent directories are removed.
- The `toSorted()` call makes the first assertion independent of removal order.
