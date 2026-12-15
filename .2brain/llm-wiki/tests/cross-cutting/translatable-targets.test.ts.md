---
source: tests/cross-cutting/translatable-targets.test.ts
source_sha256: 06feee418ab60a9c9e0fcdcdddf9955a026b3a8264186c716d7472d9bc9c0e3a
context_sha256: 2c8db1c9fd8a62a0dff4cab9d8cdacb676dc474883dc6b6e58ddbbdf27c0d2e8
generated_at: 2026-12-14T13:03:06.932836+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/cross-cutting/translatable-targets.test.ts

## Purpose
A cross-cutting test that checks every entry in the `translatables` registry points at a real Mongoose collection and real schema fields. Without it, a typo or renamed field would only surface as a 500 on someone's first translation edit, since nothing else reads `collection`/`fieldRules` before the write path does.

## Key elements
- `translatables`: result of `resolveTranslatables(enabledModules)`, the targets the enabled modules declare.
- `modelsByCollection`: `Map` of every registered Mongoose model, keyed by its actual `collection.name`.
- `entries`: `Object.entries(translatables)`; may be empty.
- Test "names a collection an actual model owns": per entry (`it.each`), asserts `modelsByCollection` has `target.collection`.
- Test "names fields the collection's schema actually declares": per entry, looks up the model and asserts `schema.path(field)` is defined for each key in `target.fieldRules.shape`.
- Canary test "has an entry whenever a deployed module writes a `translatables` manifest field": reads each enabled module's own `module.ts` and checks that the registry is non-empty exactly when at least one module declares `translatables:`.

## Relationships
- `src/kernel/registry.ts`: provides `resolveTranslatables`, which builds the registry under test.
- `src/modules.ts`: provides `enabledModules`, the input to the registry and the list scanned by the canary test.
- `tests/support/paths.ts`: provides `MODULES_ROOT` (imported as `@tests/paths`), used to locate each module's directory for the canary test.

## Notes
- The two per-entry tests are wrapped in `if (entries.length > 0)` because `it.each` rejects an empty table. The canary test guards against the registry being empty because the manifest stopped being read.
- The canary detects declarations with a regex, `/^ {4}translatables:/m`, which requires the key at exactly four-space indentation at the start of a line. A different indentation or formatting would not be detected.
- The set of models is read with `mongoose.modelNames()` when the file loads, so only models already registered at that point are seen. Nothing here imports models explicitly; they are assumed to be registered as a side effect of importing `enabledModules`.
