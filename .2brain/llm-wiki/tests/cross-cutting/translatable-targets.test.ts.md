---
source: tests/cross-cutting/translatable-targets.test.ts
generated_at: 2026-12-14T08:34:00.286965+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/cross-cutting/translatable-targets.test.ts

## Purpose
A cross-cutting test that checks every `translatables` manifest entry from the enabled modules points at a real Mongoose collection and real schema fields. Nothing else reads `collection`/`fieldRules` before the translation write path does. Without this test, a typo or renamed field would show up as a 500 on someone's first translation edit.

## Key elements
- `translatables`: result of `resolveTranslatables(enabledModules)`, the translatable targets the enabled modules declare.
- `modelsByCollection`: a `Map` of every registered Mongoose model, keyed by its actual collection name (`model.collection.name`).
- `entries`: `Object.entries(translatables)`, which may be empty.
- Per-entry test, "names a collection an actual model owns": asserts `target.collection` exists in `modelsByCollection`.
- Per-entry test, "names fields the collection's schema actually declares": for each key of `target.fieldRules.shape`, asserts `schema.path(field)` is defined on the matching model.
- Canary test, "has an entry whenever a deployed module writes a `translatables` manifest field": scans each enabled module's `module.ts` (under `MODULES_ROOT/<name>/`) for a line matching `/^ {4}translatables:/m`. It then asserts that `entries` is non-empty exactly when at least one module declares the field.

## Relationships
- `src/kernel/registry.ts`: supplies `resolveTranslatables`, which builds the registry under test.
- `src/modules.ts`: supplies `enabledModules`. These are the modules resolved for targets, and the canary uses their `name` values to locate each module's own file.
- `tests/support/paths.ts`: imported as `@tests/paths`; supplies `MODULES_ROOT`, the base directory for locating each module's `module.ts`.

## Notes
- The two per-entry `it.each` blocks are only registered when `entries.length > 0`, because `it.each` rejects an empty table.
- The canary guards against the manifest silently ceasing to be read: an empty registry must mean nothing translatable is deployed.
- The canary is a text match on the source (four-space-indented `translatables:`), so it depends on the formatting of module files.
- Model lookup depends on models already being registered with Mongoose when the file loads.
