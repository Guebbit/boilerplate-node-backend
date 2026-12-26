---
source: tests/cross-cutting/translatable-targets.test.ts
source_sha256: 06feee418ab60a9c9e0fcdcdddf9955a026b3a8264186c716d7472d9bc9c0e3a
context_sha256: 2c8db1c9fd8a62a0dff4cab9d8cdacb676dc474883dc6b6e58ddbbdf27c0d2e8
generated_at: 2026-12-24T23:36:23.146185+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/cross-cutting/translatable-targets.test.ts

## Purpose
A Jest-style test that checks every `translatables` manifest entry from the enabled modules points at a real Mongoose collection and real schema fields. Nothing else reads `collection` or `fieldRules` before a translation write, so a typo or renamed field would otherwise show up as a 500 on someone's first translation edit instead of a failing test.

## Key elements
- `translatables`: the result of `resolveTranslatables(enabledModules)`, an object keyed by entity type.
- `modelsByCollection`: a `Map` of every registered Mongoose model, keyed by its real `collection.name`.
- `entries`: `Object.entries(translatables)`. It is empty when no deployed module owns translatable content.
- Per-entry test "names a collection an actual model owns": asserts `modelsByCollection` has `target.collection`.
- Per-entry test "names fields the collection's schema actually declares": for each key of `target.fieldRules.shape`, asserts `schema.path(field)` is defined on the model.
- Canary test "has an entry whenever a deployed module writes a `translatables` manifest field": checks that `entries` is non-empty exactly when at least one enabled module declares `translatables`.

## Relationships
- `src/kernel/registry.ts`: supplies `resolveTranslatables`, which builds the registry under test.
- `src/modules.ts`: supplies `enabledModules`, the modules whose manifests are resolved and whose names the canary test uses to locate each module's `module.ts` file.
- `tests/support/paths.ts`: supplies `MODULES_ROOT` (imported as `@tests/paths`). The canary test joins it with each enabled module's name to read that module's `module.ts` from disk.

## Notes
- The two per-entry tests are registered only when `entries.length > 0`, because `it.each` rejects an empty table.
- Without the canary, an empty registry could mean either "nothing translatable is deployed" or "the manifest stopped being read". The canary tells these apart.
- The canary detects declarations with a regex on the module's source file, `/^ {4}translatables:/m`. It matches only a `translatables:` key indented exactly four spaces at the start of a line, so it depends on that formatting.
- The test relies on Mongoose models already being registered when the file runs. It does not import models itself, apart from the imports above, and reads `mongoose.modelNames()` at module load.
