---
source: tests/cross-cutting/translatable-targets.test.ts
generated_at: 2026-12-19T04:42:38.603898+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/cross-cutting/translatable-targets.test.ts

## Purpose
A cross-cutting test that checks every entry in the `translatables` registry points at a real Mongoose collection and real schema fields. Nothing else reads `collection`/`fieldRules` before the translation write path does, so a typo or renamed field would otherwise only show up as a 500 on someone's first translation edit.

## Key elements
- `translatables`: the registry from `resolveTranslatables(enabledModules)`.
- `modelsByCollection`: a `Map` of every registered Mongoose model, keyed by its actual collection name (`model.collection.name`).
- `entries`: `Object.entries(translatables)`, which may be empty.
- Per-entry test, "names a collection an actual model owns": asserts `modelsByCollection` has `target.collection`.
- Per-entry test, "names fields the collection's schema actually declares": for each key in `target.fieldRules.shape`, asserts `schema.path(field)` is defined on the matching model.
- Canary test, "has an entry whenever a deployed module writes a `translatables` manifest field": it reads each enabled module's own `module.ts` (under `MODULES_ROOT/<name>/`) and matches `/^ {4}translatables:/m`. It then asserts that the registry is non-empty exactly when at least one module declares the field.

## Relationships
- `src/kernel/registry.ts`: provides `resolveTranslatables`, which builds the registry under test.
- `src/modules.ts`: provides `enabledModules`. These are the modules resolved into the registry and scanned by the canary.
- `tests/support/paths.ts`: imported as `@tests/paths`. It provides `MODULES_ROOT`, used to locate each module's `module.ts`.

## Notes
- The two per-entry tests are registered only when `entries.length > 0`, because `it.each` rejects an empty table. The canary test guards against an empty registry meaning "the manifest stopped being read".
- The canary detects the field by a source-text regex that expects `translatables:` indented exactly four spaces at the start of a line. A module formatted differently would not be counted.
- `modelsByCollection` depends on the Mongoose models already being registered when the file loads.
