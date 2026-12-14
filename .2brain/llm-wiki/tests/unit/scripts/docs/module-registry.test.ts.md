---
source: tests/unit/scripts/docs/module-registry.test.ts
source_sha256: 6d3df2915eec11109e917ba845d2934aafb56093915bc9e7c33bd8ddd49da394
context_sha256: 375d579de502ebcc0e26e85ccea44a9c76eaef79b15f808e245e77402144eb29
generated_at: 2026-12-14T09:25:43.659920+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/docs/module-registry.test.ts

## Purpose
Unit tests for the generated module registry: which module folders it lists and in what order. The tests run against a scratch `src/modules` tree in a temp directory. Whether the checked-in registry file is up to date is not tested here. The file's own header says that is covered by `regenerate --check`.

## Key elements
- `root` / `beforeEach` / `afterEach`: each test gets a fresh temp directory from `mkdtempSync` under `os.tmpdir()`, which is removed after the test.
- `writeModule(name, withModuleTs = true)`: creates a module folder under `root`. It writes a stub `module.ts` (`export {};`) unless `withModuleTs` is `false`.
- `describe('renderModuleRegistry')`: tests the pure rendering of a list of folder names.
  - Each name produces an import of the form `import adminKey from './modules/admin-key/module';`. The folder name is converted to a camelCase identifier.
  - The names appear in the given order in the `enabledModules` list.
  - The names appear as string-literal members of the `ModuleName` union, such as `'admin-key'` and `'notes'`.
  - An empty input renders `enabledModules: AppModule[] = [];` and `ModuleName = never;`.
- `describe('moduleRegistryFor')`: tests scanning a directory.
  - A folder with a `module.ts` is listed.
  - A folder without a `module.ts` is omitted.
  - Modules come out in alphabetical order (`apiKeys, notes, site`), whatever their `dependsOn` say.

## Relationships
Imports `moduleRegistryFor` and `renderModuleRegistry` from `scripts/docs/module-registry.ts`, the only module under test. `renderModuleRegistry` is called with explicit name arrays. `moduleRegistryFor` is called with the temp directory path.

## Notes
- Assertions are `toContain` / `not.toContain` checks on exact substrings of the output, including whitespace such as `'[\n    apiKeys,\n    notes\n]'`. Changes to the generated formatting will break them.
- `beforeEach`, `afterEach`, `describe`, `it` and `expect` are not imported, so they come from the test runner's globals.
