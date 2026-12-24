---
source: tests/unit/scripts/scaffold/scenario-registry.test.ts
source_sha256: a41b9ebf450c2563c8bf13ccb1c6627eb953991cf6c27499fe86181beb03e1c6
context_sha256: b81f3987f4af0a0c5d57a3374700f2cecd50e52bc425943cb04f8be8fe9d6c5f
generated_at: 2026-12-24T23:44:45.380226+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/scaffold/scenario-registry.test.ts

## Purpose
Jest unit tests for the scenario registry generator in `scripts/scaffold/scenario-registry.ts`. The generator scans a checkout's `scenarios/` folder and renders generated registry files. The tests build a throwaway checkout in a temp directory and check which entries each registry collects, skips, or rejects. They also check the write and staleness flow.

## Key elements
- `identity`: a stand-in formatter that returns content unchanged, because Prettier cannot load under Jest. Registries are compared exactly as generated.
- `root` and `write(relative, content)`: the temp checkout path and a helper that creates a file (and its folders) under it.
- `rendered(file)`: calls `renderScenarioRegistries(root, identity)` and returns the content for one registry file, or `''` if it is missing.
- `beforeEach` / `afterEach`: seed the temp root with sample scenario files, then delete it. The seeded files are:
  - fixture modules `products` and `api-keys`
  - a non-fixture `accounts` file
  - a `<name>.scenario` file for `shop`
  - a `payments` doubles folder with register and levers files
  - a bare `mail` file in the doubles folder
- Test cases cover:
  - **Fixtures:** a file is collected only if it exports `moduleFixture`. Names are camelCased in the import, and the key stays kebab-case (`'api-keys': apiKeys`).
  - **Scenarios:** `<name>.scenario.ts` files are collected under their name. One that exports no `scenario` makes rendering reject, with an error naming the file.
  - **Doubles:** `registerDouble` is collected from folders with a `register` file.
  - **Development doubles:** `registerDevelopmentDouble` from a `development` file goes only into the development list, not the main doubles list.
  - **Levers:** `installLever` is collected from folders with a `levers` file.
  - **Partial folders:** a doubles folder is skipped in a registry whose file it lacks. Entries come out sorted (`billingDouble, paymentsDouble`).
  - **Persona ids:** `personaIds` exports are spread into `modulePersonaIds`. With none, the result is an empty `{  }`.
  - **Deletion:** deleting a source file drops its entry on the next render.
  - **Write and stale:** `staleScenarioRegistries` lists all six registries before the first write. `writeScenarioRegistries` returns the files it wrote. Both return `[]` once the files are current.

## Relationships
- Imports from `scripts/scaffold/scenario-registry.ts`: the registry path constants (`FIXTURE_REGISTRY`, `SCENARIO_REGISTRY`, `PERSONA_IDS_REGISTRY`, `DOUBLES_REGISTRY`, `DEVELOPMENT_DOUBLES_REGISTRY`, `LEVERS_REGISTRY`) and the functions `renderScenarioRegistries`, `staleScenarioRegistries` and `writeScenarioRegistries`.
- The tests call these functions with the temp root and the `identity` formatter. The real checkout is not touched.

## Notes
- Assertions are substring checks on generated text, so they depend on the exact output format. Examples are `export const scenarioFixtures = { shop };` and the empty `{  }` with two spaces.
- The write/stale test expects the registries in the fixed order fixture, scenario, persona ids, doubles, development doubles, levers.
- The tests show the registries are derived entirely from the file layout, so nothing is edited by hand.
