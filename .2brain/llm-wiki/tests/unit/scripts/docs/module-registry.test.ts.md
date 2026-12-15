---
source: tests/unit/scripts/docs/module-registry.test.ts
source_sha256: 6d3df2915eec11109e917ba845d2934aafb56093915bc9e7c33bd8ddd49da394
context_sha256: 375d579de502ebcc0e26e85ccea44a9c76eaef79b15f808e245e77402144eb29
generated_at: 2026-12-14T14:11:07.730957+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/docs/module-registry.test.ts

## Purpose
Unit tests for the generated module registry: which module folders it lists and in what order. The tests run against a scratch `src/modules` tree in a temp directory. Whether the committed registry file is up to date is not tested here. The file's header comment says that is checked by `regenerate --check`.

## Key elements
- `root`: path of a throwaway directory. `beforeEach` creates it with `mkdtempSync` under the OS temp dir, and `afterEach` removes it.
- `writeModule(name, withModuleTs = true)`: creates a module folder under `root`. It writes a stub `module.ts` (`export {};`) unless `withModuleTs` is false.
- `describe('renderModuleRegistry')`:
  - Given `['admin-key', 'notes']`, the output has the import `import adminKey from './modules/admin-key/module';`. It lists `adminKey` and `notes` in order, and writes the `ModuleName` union as `'admin-key' | 'notes'`. Folder names are converted to camelCase identifiers.
  - Given an empty list, the output has `enabledModules: AppModule[] = [];` and `ModuleName = never;`.
- `describe('moduleRegistryFor')`, which scans a modules directory:
  - A folder with a `module.ts` is imported.
  - A folder without a `module.ts` is left out.
  - Modules are listed alphabetically (`apiKeys`, `notes`, `site`), "whatever their dependsOn say".

## Relationships
Imports `moduleRegistryFor` and `renderModuleRegistry` from `scripts/docs/module-registry.ts` and tests only those two exports. `renderModuleRegistry` takes a list of folder names and returns the registry text. `moduleRegistryFor` takes a modules directory and returns the registry text for the folders in it.

## Notes
- The assertions are substring checks (`toContain`) on the rendered text. They include exact whitespace, such as `[\n    apiKeys,\n    notes,\n    site\n]` and the 4-space indent. A formatting change in the renderer will break these tests.
- `beforeEach`, `afterEach`, `describe`, `it` and `expect` are not imported. They come from the test runner's globals.
