---
source: tests/unit/scripts/scaffold/scenario-registry.test.ts
generated_at: 2026-12-19T04:50:49.692748+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/scaffold/scenario-registry.test.ts

## Purpose
Jest unit tests for `scripts/scaffold/scenario-registry.ts`, which generates registry files by scanning a `scenarios/` folder tree. Each test builds a throwaway checkout in a temp directory, renders the registries, and asserts on the generated text. The suite shows that registry entries come from the files on disk and that no registry text is edited by hand.

## Key elements
- `identity`: a formatter stub that returns content unchanged. Prettier can't load under Jest, so registries are compared as generated.
- `root`, `write(relative, content?)`: the temp checkout path and a helper that writes a file under it, creating folders as needed. The default content is `export {};`.
- `rendered(file)`: calls `renderScenarioRegistries(root, identity)` and returns the content for one registry file, or `''` if it isn't found.
- `beforeEach` / `afterEach`: seed a fixture tree, then delete it. The tree holds the `products`, `api-keys`, `accounts`, `shop.scenario`, `payments` doubles (register and levers), and `mail` files.
- The `scenario registries` suite covers these cases:
  - **Fixtures:** a file is collected only if it exports `moduleFixture`. Names are camel-cased for the import (`api-keys` becomes `apiKeys`) and the original name is the key. `accounts.ts` is ignored.
  - **Scenarios:** `<name>.scenario.ts` files are collected under their name. A scenario file that exports no `scenario` makes rendering reject, with an error naming the file.
  - **Doubles:** `registerDouble` is collected from `doubles/<folder>/register.ts`. A folder that exports `registerDevelopmentDouble` from its `development.ts` file (the test writes `doubles/account/development.ts`) goes only in the development list, not the main one.
  - **Levers:** `installLever` is collected from `doubles/<folder>/levers.ts`.
  - **Partial folders:** a doubles folder with only one of its two files appears only in the registry for the file it has. Entries come out sorted by folder name.
  - **Persona ids:** `personaIds` exports are spread into `modulePersonaIds`. The result is an empty object when no module declares any.
  - **Deletion:** removing a source file or folder drops its entries from the output.
  - **Write and stale:** `staleScenarioRegistries` lists all six registries before a write and nothing after. `writeScenarioRegistries` returns the files it changed, and returns `[]` when run again.

## Relationships
- Imports from `scripts/scaffold/scenario-registry.ts`: the registry path constants `FIXTURE_REGISTRY`, `SCENARIO_REGISTRY`, `PERSONA_IDS_REGISTRY`, `DOUBLES_REGISTRY`, `DEVELOPMENT_DOUBLES_REGISTRY` and `LEVERS_REGISTRY`, plus `renderScenarioRegistries`, `staleScenarioRegistries` and `writeScenarioRegistries`.
- Nothing from that module is mocked. The tests run against a real temporary directory, and only the formatter argument is replaced by `identity`.

## Notes
- The order of the six registries in the stale and write results is asserted exactly: fixture, scenario, persona ids, doubles, development doubles, levers.
- Several assertions match literal generated text, such as `= [paymentsDouble];` and `{  }` with two spaces for an empty object. Because the formatter is bypassed, changes to the generator's whitespace will break these tests.
- Each test gets a fresh temp root, and `rmSync` cleans it up afterward.
