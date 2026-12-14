---
source: tests/unit/kernel/translation.test.ts
source_sha256: 64f32b976a8f9f66a3625a82b8d95a9fc94e86975fd612cc395fc111400f365e
context_sha256: 3536633dcd82b25774c3da6c90e1ab1f6fb27b27492bb380baf626d4297fea40
generated_at: 2026-12-14T09:17:20.397530+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/kernel/translation.test.ts

## Purpose
Unit tests for the translation port in `@kernel/translation`: registering a port, then resolving, removing, searching, planning, writing and reading translations, plus `applyTranslations`, the overlay a read path runs on an already wire-shaped page. The suite treats "no port registered" as a safe, ordinary state, so a unit test that never imports `modules/locales` doesn't throw when resolving a product's title. It mirrors `overrides.test.ts` in spirit. `localeCandidatesFor` cases are deliberately not here; they live in the catalog test under `@infrastructure/i18n`.

## Key elements
- `fakePort(overrides)`: builds a `TranslationPort` double whose methods (`resolve`, `removeAll`, `search`, `plan`, `write`, `readAll`, `readServed`) are `jest.fn()` mocks with empty defaults. `canPreviewDrafts` returns `false` by default. Each test can override any method.
- `afterEach` calls `registerTranslationPort(undefined)` to reset the port between tests.
- `describe('resolveTranslations')`:
  - Returns an empty map with no port, and for an empty batch without calling the port.
  - Passes its arguments to the port unchanged.
  - A second registration replaces the first.
- `describe('removeTranslations')`:
  - Returns `0` with no port or an empty list.
  - Delegates to the port and returns its count.
  - Passes the caller's `ClientSession` through.
- `describe('searchTranslatedEntityIds')`: returns `[]` with no port, otherwise delegates with the exact arguments.
- `describe('planTranslations')`:
  - Sets `NODE_FALLBACK_LOCALE=en` in a `beforeEach`.
  - With no port, an empty batch plans `{ planned: [] }`.
  - With no port, any non-default locale returns a 422 with `details: { field: <locale> }`.
  - With no port, the default locale returns a 422 whose message matches "default language". This covers both upserts and deletes (`null`).
  - Checks `isTranslationAvailable()` is `false` until a port is registered.
  - Otherwise delegates to `port.plan`.
- `describe('writeTranslations')`: does nothing with no port. With a port, it delegates `(entity, id, plan, translatorId, session)`, including the transaction session.
- `describe('readAllTranslations')` and `describe('readServedTranslations')`: return an empty map with no port, otherwise delegate. The served read calls `readServed` and not `readAll`.
- `describe('applyTranslations')`:
  - Returns items unchanged for an empty batch or with no port.
  - Overlays resolved fields onto matching items by `id`.
  - Leaves unmatched items as the same object reference.
  - Resolves against the ambient locale, base and fallback.

## Relationships
- Tests `src/kernel/translation.ts`: `applyTranslations`, `isTranslationAvailable`, `isTranslationPlan`, `planTranslations`, `readAllTranslations`, `readServedTranslations`, `registerTranslationPort`, `removeTranslations`, `resolveTranslations`, `searchTranslatedEntityIds`, `writeTranslations`, and the `TranslationPort` type.
- Imports from `@infrastructure/i18n` (`src/infrastructure/i18n/index.ts`): `createPreviewContext`, `resetServedLanguages`, `runWithLocale`, `runWithLocaleContext` and `setServedLanguages`. These set the ambient locale, preview and served-language state. The visible part of the file only uses `runWithLocale` (in the `applyTranslations` tests). The sibling `context.ts` and `served.ts` files in that folder aren't imported directly.
- `@tests/environment` (`tests/support/environment.ts`): `setEnvironment` sets `NODE_FALLBACK_LOCALE`.
- `@tests/stub` (`tests/support/stub.ts`): `asStub` produces a fake `ClientSession`.

## Notes
- Port registration is global state. The `afterEach` reset is what keeps tests independent, so new tests must not depend on a port left over from an earlier one.
- Several tests assert the port was called with a trailing `undefined` (the absent session), so the argument count matters.
