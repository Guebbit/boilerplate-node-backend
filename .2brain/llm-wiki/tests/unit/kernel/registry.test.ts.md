---
source: tests/unit/kernel/registry.test.ts
source_sha256: c2135552415dd5f63dc62deddc356c2fce861e515091c58b8d7cf65cdff8af89
context_sha256: 6e86ba404c15de79480d9fb60c5c315d92de4e2805d2d7dc154dd0f3ac325c05
generated_at: 2026-12-14T09:16:59.941688+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/kernel/registry.test.ts

## Purpose
Unit tests for the kernel registry (`@kernel/registry`). They check that `registerModules` calls each module's `subscribe`, and that the `resolve*` helpers flatten per-module declarations into a single lookup or array. They also check that duplicate or malformed declarations fail at boot. Each test builds stub `AppModule` objects, with no real modules.

## Key elements
- **`titleRules` / `bodyRules`**: small `z.strictObject` schemas with one optional string field each. They serve as `fieldRules` in the translatable stubs.
- **`registerModules`**:
  - Calls `subscribe` once on every module that declares one.
  - A module with no `subscribe` is skipped without error.
- **`resolveTranslatables`**:
  - Merges modules into one lookup keyed by `entityType`.
  - Returns `{}` when none are declared.
  - Throws, with the duplicated `"product"` key in the message, when two modules declare the same `entityType`.
- **`resolvePersonalDataSections`**:
  - Flattens every module's sections into one array, in declaration order.
  - `'none'` contributes nothing.
  - A module with several sections contributes all of them.
- **`resolvePersonalDataMinimisers`**: collects only the `minimise` hooks that are declared, in order. It skips sections and modules without one.
- **`resolvePublicEvents`**:
  - Builds a lookup keyed by domain event name, e.g. `order.created`.
  - Returns `{}` when none are declared.
  - Throws on a duplicate event name.
- **`resolveSitemapSources`**:
  - Builds a lookup keyed by source name.
  - Returns `{}` when none are declared.
  - Throws on a duplicate name.
  - Rejects names that are not lowercase letters. The `it.each` cases are `blog-posts`, `Notes`, `notes2`, the empty string and a 33-character string, and the error must match `/lowercase letters/`.
- **`resolveStaffReadPurposes`**: merges per-module declarations into one lookup keyed by audit action. The visible part of the file shows only the first test.

`resolveLanguageNeutralReads` and `resolveFigures` are imported, but their tests are not in the visible part of the file.

## Relationships
- **`src/kernel/registry.ts`**: the module under test. All the `resolve*` functions, `registerModules` and the `AppModule` type come from it.
- **`src/infrastructure/observability/audit.ts`**: supplies `coreAuditActions`, such as `SECURITY_FORBIDDEN` and `SECURITY_UNAUTHORIZED`. These are the keys in the `staffReadPurposes` tests.

## Notes
- The header says there are deliberately no duplicate-module-name, unknown-dependency or cycle tests. `AppModule` has no `dependsOn` field. Module dependencies are checked by `.dependency-cruiser.cjs` from each module's declaration file, not at boot.
- These tests check shape and merging only. Whether a translatable names a real collection and real fields is left to `tests/cross-cutting/translatable-targets.test.ts`. Whether a public event matches a real domain event is left to the webhook producers test.
- Every stub module sets `personalData` (`'none'` or an array of sections).
- The `resolvePublicEvents` doc comment sits above the `resolvePersonalDataMinimisers` block. The minimisers block was inserted between that comment and its `describe`, so the comment is separated from the code it describes.
