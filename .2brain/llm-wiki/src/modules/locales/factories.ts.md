---
source: src/modules/locales/factories.ts
source_sha256: 3c1ab5fb19c554546a134bbdbe28611aabdb1646701b63844e7c8c0add0265f9
context_sha256: e1f7e0fc483013c6594ea93662f0ae129e1ad75eaca6b4091f8b901b42527056
generated_at: 2026-12-29T06:29:35.251471+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/locales/factories.ts

## Purpose
Builds test/seed fixtures for the locales module: one for a language row and one for a translated-string entry row. The two are separate because the collections are addressed differently (a language by a pinned `_id`, an entry by the pair `(locale, key)`). Both pin an id, because `insertIfAbsent`/`upsertById` key their idempotency on it. Fields a factory doesn't set fall through to the schema `default:` values in `./model`, so seeded data reflects the schema rather than the factory's guesses.

## Key elements
- `makeLocale(overrides)` builds a `LocaleFixture` for `localeRepository.create`.
  - It takes `id`, `createdAt` and `updatedAt` out of the overrides and passes them to `identityOf`.
  - It defaults `name` and `nativeName` to `tag`.
  - It always sets `baseLanguage` via `deriveBaseLanguage(tag)`.
  - It then spreads the remaining overrides through `stripUndefined`.
- `makeLocaleEntry(overrides)` builds a `LocaleEntryFixture` for `localeEntryRepository.create`. It is `identityOf(...)` plus the remaining overrides passed through `stripUndefined`, and sets no other defaults.
- `LocaleOverrides` is `OverridesFor<Language>` plus a required `tag: string`.
- `LocaleFixture` is `Partial<LocaleDocument>` with `_id` and `tag` required.
- `LocaleEntryOverrides` is `OverridesFor<Omit<LocaleEntry, 'etag'>>` plus required `locale` and `key`.
- `LocaleEntryFixture` is `Partial<LocaleEntryDocument>` with `_id`, `locale` and `key` required.

## Relationships
- `@infrastructure/persistence/factories` supplies `identityOf` (the `_id` and timestamp handling) and the `OverridesFor` type.
- `@infrastructure/object-guards` supplies `stripUndefined`, which keeps unset override keys from clobbering schema defaults.
- `./model` supplies `deriveBaseLanguage` and the `LocaleDocument` and `LocaleEntryDocument` types.
- `@types` supplies the `Language` and `LocaleEntry` domain types.
- The sibling files `tests/factories.ts` and the integration tests (`model.test.ts`, `repository.test.ts`, `update-audit.test.ts`) are the related test-side modules in the graph.

## Notes
- `baseLanguage` is derived on purpose, the same way `createLanguage` derives it. A fixture that stated its own could produce data the API can never create. Because `...fields` is spread last, an explicit `baseLanguage` override would still win, if `OverridesFor<Language>` allows one.
- `tag` is BCP 47 and the schema lowercases it on write, so a fixture may state it in either case. `baseLanguage` is derived from the raw `tag` passed in.
- `LocaleEntryOverrides` omits `etag`, so entry fixtures cannot set one.
