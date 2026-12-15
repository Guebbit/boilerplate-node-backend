---
source: tests/unit/scripts/scaffold/scenario-registry.test.ts
source_sha256: a41b9ebf450c2563c8bf13ccb1c6627eb953991cf6c27499fe86181beb03e1c6
context_sha256: b81f3987f4af0a0c5d57a3374700f2cecd50e52bc425943cb04f8be8fe9d6c5f
generated_at: 2026-12-14T14:17:33.953598+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/scaffold/scenario-registry.test.ts

## Purpose
Jest unit tests for the scenario registry generator in `scripts/scaffold/scenario-registry.ts`. They check that the generated registry files are built from the scenario files found on disk, so that adding or deleting a file changes the output with no hand-edited registry text.

## Key elements
- **`identity`**: a stand-in formatter that returns content unchanged. The file's comment says Prettier cannot load under Jest, so output is compared as generated.
- **`root` / `write()`**: a temporary checkout created in `beforeEach` with `mkdtempSync` and removed in `afterEach`. `write()` creates a file and its folders under it.
- **`rendered(file)`**: calls `renderScenarioRegistries(root, identity)` and returns the content for one registry file name.
- **Fixture layout built in `beforeEach`** (all paths are inside the temp root, not the real repository):
  - Two fixture files under `scenarios/` export `moduleFixture`.
  - One more file under `scenarios/` exports neither `moduleFixture` nor `scenario`.
  - One `<name>.scenario.ts` file under `scenarios/` exports `scenario`.
  - A `support/doubles/` folder for one double holds a `register` file and a `levers` file.
  - A bare file directly in `support/doubles/`, outside any double's folder.
- **Test cases**:
  - Fixture registry: files are collected by the `moduleFixture` export, others are ignored, and kebab-case names are quoted with camelCase aliases (`'api-keys': apiKeys`).
  - Scenario registry: `<name>.scenario.ts` files are collected, and one that exports no `scenario` makes the render reject with an error naming the file.
  - Doubles registry: collects `registerDouble` from each doubles folder that has a `register` file.
  - Development doubles registry: a folder exporting `registerDevelopmentDouble` appears only in this list, not in the main doubles list.
  - Levers registry: collects `installLever` from each doubles folder that has a `levers` file.
  - A folder with only one of the two files appears only in the registry it qualifies for. Entries are sorted alphabetically.
  - Persona ids registry: collects the `personaIds` export from module files. With none, the output is an empty object (`{  }`).
  - Deleting a source file or folder removes its entry from the next render.
  - Write and stale detection: `staleScenarioRegistries` lists all six registries before a write and none after. `writeScenarioRegistries` returns the files it changed, and returns `[]` on a second run.

## Relationships
Imports from `scripts/scaffold/scenario-registry.ts` the six registry file-name constants (`FIXTURE_REGISTRY`, `SCENARIO_REGISTRY`, `PERSONA_IDS_REGISTRY`, `DOUBLES_REGISTRY`, `DEVELOPMENT_DOUBLES_REGISTRY`, `LEVERS_REGISTRY`) and three functions: `renderScenarioRegistries`, `staleScenarioRegistries` and `writeScenarioRegistries`. All three take a root directory and a formatter callback `(root, file, content) => Promise<string>`.

## Notes
- The expected order of the six registries from stale and write is fixed: fixtures, scenarios, persona ids, doubles, development doubles, levers.
- Assertions are substring matches on generated text, so they depend on the exact output format. This includes `= [paymentsDouble];` and `{  }` with two spaces for an empty object.
- The tests use real temp directories on disk, not mocks.
