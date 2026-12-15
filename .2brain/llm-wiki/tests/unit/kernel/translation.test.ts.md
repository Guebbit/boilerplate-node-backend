---
source: tests/unit/kernel/translation.test.ts
source_sha256: f7c9c515d167f362a912768e0dbf1f03dfc3107495a8a3afc4b0c0a8c29d12da
context_sha256: 3536633dcd82b25774c3da6c90e1ab1f6fb27b27492bb380baf626d4297fea40
generated_at: 2026-12-14T14:02:07.784416+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/kernel/translation.test.ts

## Purpose
Unit tests for the kernel translation port (`@kernel/translation`): registering a port, resolving, removing, searching, planning, writing and reading translations, plus `applyTranslations`, the overlay a read path applies to already wire-shaped items. A recurring theme is that having no registered port must be a safe, ordinary state. A unit test that never imports `modules/locales` must not throw when it resolves a product's title. The file says it mirrors `overrides.test.ts` in spirit.

## Key elements
- **`fakePort(overrides)`**: builds a `TranslationPort` double. Every method is a `jest.fn()` with a benign default, and `canPreviewDrafts` returns `false`. Tests override individual methods.
- **`afterEach`**: calls `registerTranslationPort(undefined)` to unregister the port between tests.
- **`resolveTranslations`**: covers these cases:
  - Returns an empty map with no port.
  - Skips the port for an empty batch.
  - Delegates arguments unchanged, including a trailing `undefined` session argument.
  - A second registration replaces the first.
- **`removeTranslations`**: returns `0` with no port or an empty list. Otherwise it delegates to `removeAll` and passes through the caller's `ClientSession`.
- **`searchTranslatedEntityIds`**: returns `[]` with no port. Otherwise it delegates to `search` with the same arguments.
- **`planTranslations` / `isTranslationPlan` / `isTranslationAvailable`**:
  - Unregistered and empty batch: returns `{ planned: [] }`.
  - Unregistered with a non-default locale, or with the default locale (upsert or `null` delete): returns a 422 error. The error's `details` is `{ field: <locale> }`. The default-locale message matches `/default language/`.
  - `NODE_FALLBACK_LOCALE` is set to `en` via `setEnvironment`.
  - `isTranslationAvailable()` is `false` only when no port is registered.
- **`writeTranslations`**: does nothing with no port. Otherwise it delegates `(entity, id, plan, translatorId, session)`, and the session joins the caller's transaction.
- **`readAllTranslations` / `readServedTranslations`**: return an empty map with no port. Otherwise they delegate to `readAll` or `readServed` respectively. The served read does not call `readAll`.
- **`applyTranslations`**: returns empty or unregistered input unchanged. A resolved field is overlaid onto the matching item by `id`, using `runWithLocale('it', …)`. An item with no matching row is returned as the same object. The visible tests also begin checking resolution against the ambient locale, base and fallback. The prompt cuts off partway through that test, so later cases are not covered here.

## Relationships
- **`src/kernel/translation.ts`**: the module under test. It supplies all the functions and the `TranslationPort` type.
- **`src/infrastructure/i18n`** (`index.ts`, `context.ts`, `served.ts`): imports `createPreviewContext`, `resetServedLanguages`, `runWithLocale`, `runWithLocaleContext` and `setServedLanguages` from the barrel. These set the ambient locale and served-language context for `applyTranslations`. Within the visible content only `runWithLocale` is used.
- **`tests/support/stub.ts`** (`@tests/stub`): `asStub` makes a fake `ClientSession`.
- **`tests/support/environment.ts`** (`@tests/environment`): `setEnvironment` sets `NODE_FALLBACK_LOCALE`.

## Notes
- Tests assert "exactly what it was given" delegation, so the port is called with an explicit trailing `undefined` when no session is passed.
- The port is module-level state. The `afterEach` reset is what keeps tests isolated.
- The header comment says `localeCandidatesFor` cases live in a separate catalog test under `@infrastructure/i18n`, not in this file.
