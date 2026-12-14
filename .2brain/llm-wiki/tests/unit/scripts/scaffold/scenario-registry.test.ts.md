---
source: tests/unit/scripts/scaffold/scenario-registry.test.ts
generated_at: 2026-12-14T09:32:15.343911+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/scaffold/scenario-registry.test.ts

## Purpose
Jest unit tests for the scenario registry generator in `scripts/scaffold/scenario-registry.ts`. The generator scans a `scenarios/` tree and produces registry source files. The tests check which files are collected into each registry, what the generated text contains, and how the stale/write workflow behaves.

## Key elements
- `identity`: a no-op formatter passed in place of Prettier, which cannot load under Jest. Registries are therefore compared exactly as generated.
- `write(relative, content)`: creates a file, and its folder, under the throwaway root.
- `rendered(file)`: calls `renderScenarioRegistries(root, identity)` and returns the content for one registry file, or `''` if it is not found.
- `beforeEach` / `afterEach`: build a temp checkout with `mkdtempSync` and remove it afterwards. The temp checkout is synthetic and holds only made-up files created by the test (none of these are real repository files). It contains:
  - two files exporting `moduleFixture` (`products.ts`, `api-keys.ts`) under the temp `scenarios/` folder.
  - one file that does not export it (`accounts.ts`).
  - one `<name>.scenario.ts` file exporting `scenario` (`shop.scenario.ts`).
  - a `support/doubles/payments/` folder with a `register.ts` (`registerDouble`) and a `levers.ts` (`installLever`).
  - a loose `support/doubles/mail.ts`.
- Test cases, one `describe('scenario registries')`:
  - **Fixtures:** a file is collected by its `moduleFixture` export, and the import alias is camel-cased (`api-keys` becomes `apiKeys`). Other files are ignored.
  - **Scenarios:** `<name>.scenario.ts` files are collected into `scenarioFixtures`. A scenario file with no `scenario` export is rejected with an error naming the file.
  - **Doubles:** each doubles folder with a `register.ts` contributes its `registerDouble` to the doubles list. A folder exporting `registerDevelopmentDouble` goes only into the development list.
  - **Levers:** each doubles folder with a `levers.ts` contributes its `installLever`.
  - **Partial folders:** a folder with only one of the two files appears only in the registry it has a file for. Output is alphabetical (`billingDouble, paymentsDouble`).
  - **Persona IDs:** module files declaring `personaIds` are spread into `modulePersonaIds`. The output is an empty object when none do.
  - **Deletion:** removing a source file or folder removes its entry on the next render, with no hand-edited text.
  - **Stale/write:** the registries are stale before the first write. `writeScenarioRegistries` returns the six written files, after which both it and `staleScenarioRegistries` return `[]`.

## Relationships
- Imports from `scripts/scaffold/scenario-registry.ts`: the registry path constants (`FIXTURE_REGISTRY`, `SCENARIO_REGISTRY`, `PERSONA_IDS_REGISTRY`, `DOUBLES_REGISTRY`, `DEVELOPMENT_DOUBLES_REGISTRY`, `LEVERS_REGISTRY`) and the functions `renderScenarioRegistries`, `staleScenarioRegistries` and `writeScenarioRegistries`.
- Each function is given the temp root and the `identity` formatter as its second argument.

## Notes
- The tests rely on exact string output, for example `{  }` for an empty object, and on the order of registry files returned: fixtures, scenarios, persona IDs, doubles, development doubles, levers.
- Each test runs against a fresh temp directory under `os.tmpdir()`, so tests do not share state.
