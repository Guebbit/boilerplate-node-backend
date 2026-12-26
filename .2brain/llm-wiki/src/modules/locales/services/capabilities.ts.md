---
source: src/modules/locales/services/capabilities.ts
source_sha256: 4700618f14a5fb31acc6a5ed8e8b73dd4c0f67914910ec8475c060eba0a1c5c5
context_sha256: 5783799c7f1a8a2ce16cc8693579074b4783a92842f5869e10e6dbe08a5b09f3
generated_at: 2026-12-25T00:22:10.630195+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/locales/services/capabilities.ts

## Purpose
Builds the locale manifest: which languages a deployment offers and what each can do. It merges two tiers, languages deployed as files ("static") and languages registered as database rows ("dynamic"). The result is one list that doesn't treat the two as the same capability. It also backs the single-language read and the answer to a write on a language row.

## Key elements
- `isRightToLeft(tag)`: checks the tag's base language against a hard-coded RTL set. It uses a list because `Intl.Locale#getTextInfo` isn't available everywhere. It applies only to static languages.
- `describeLanguage(tag, inLanguage)`: returns a display name via `Intl.DisplayNames`. If that throws, it returns the tag itself.
- `staticCapability(tag, active = true)`: builds a `Language` for a file-only locale. It has the backend app only, `source: static`, `entryCount: 0`, `revision: 0` and `NO_ACTIONS`.
- `dynamicCapability(language, entryCount, standing)`: builds a `Language` for a row. It has the frontend app only and `source: dynamic`. Its `actions` come from `languageActions`, and `id` and timestamps are included when the row has them. It wraps the result with `carryVersion`.
- `mergeCapabilities(staticTags, dynamicLanguages, entryCounts, inactiveTags, standing)`: merges the two tiers keyed by tag, sorted by tag. A tag present in both becomes one row with both apps and `source: both`, using the dynamic side's display fields.
- `readDynamicTier(scope)`: loads rows, entry counts and inactive tags in parallel. On any failure it logs a warning and returns empty data, so the static half is still served.
- `callerScope(caller)`: returns the read filter for a caller via `accessibleFilterFor(caller, 'Locale')`.
- `readStanding(caller)`: returns the caller's `LanguageStanding` via `standingOnRead`.
- `listCapabilities(scope, standing)`: returns `{ locales, default, fallback }` as `LocaleCapabilities`.
- `readLanguage(tag, scope, standing)`: finds one language in `listCapabilities` using the canonicalized tag. It returns a success response or `languageNotFound()`.
- `describeStoredLanguage(document, standing)`: renders a just-written row as the manifest would list it, merging it with a matching static tag if one exists.

## Relationships
- **i18n** (`@infrastructure/i18n`: `catalog.ts`, `index.ts`, `locale-tag.ts`): supplies `listSupportedLocales`, `getDefaultLocale`, `getFallbackLocale` and `canonicalLocale`.
- **`../repository`**: `localeRepository` (`list`, `listInactiveTags`) and `localeEntryRepository` (`countEntriesByLocale`) supply the dynamic data.
- **`../model`**: provides `deriveBaseLanguage` and the `LocaleDocument` type.
- **`../apps`**: `backendApp()` and `frontendApp()` fill each language's `apps` field.
- **`./actions`**: provides `NO_ACTIONS`, `NO_STANDING`, `languageActions`, `standingOnRead` and the `LanguageStanding` type.
- **`./languages`**: provides `languageNotFound`.
- **`@kernel/access/query`**: `accessibleFilterFor` produces the caller's read scope.
- **`@infrastructure/http/response`**: `generateSuccess` and the response types.
- **`@infrastructure/persistence/versioning`**: `carryVersion` attaches the edit counter so an `ETag` can be derived.
- **`@infrastructure/adapters/logger`**: logs the dynamic-tier failure warning.
- **`@types` / `auth-context.ts`**: provide `Language`, `LocaleCapabilities`, `LocaleDirection`, `LocaleSource` and `Caller`.
- **Consumers**: `src/modules/locales/services/index.ts` and `src/modules/locales/tests/unit/service.test.ts` sit in the same graph neighborhood. The file doesn't show how they use it.

## Notes
- A visitor's scoped read drops switched-off rows. The `active` flags are therefore taken from the unscoped `listInactiveTags()`, so a deployed language stays in the list as `active: false`. This tells clients that bundle the language themselves to stop offering it.
- A database outage degrades the manifest to static-only, with a warning log and no error.
- `readLanguage` goes through `listCapabilities` on purpose, so the single-language read, write answers and the list share one representation and one scoping rule.
- Dynamic rows come from `.lean()`, so `id` is built from `_id` before any `id` transform.
- Static languages have no row, so no `id` or timestamps are invented for them.
