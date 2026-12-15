---
source: src/modules/locales/tests/factories.ts
source_sha256: adcf025e7fe402a75a2f099448f7e73e5ac430363a92b4504ae36e1d91ee9bb0
context_sha256: 3e2060f11a00483d8ad13224b18513d456b08cee67f6bc1fcd1c7b703bc1076d
generated_at: 2026-12-14T11:55:34.317559+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/locales/tests/factories.ts

## Purpose
Test-database locale factories. The builder (`makeLocale`) lives one level up, in the module's `factories.ts`. This file only persists what that builder returns, through the real locale repository.

## Key elements
- `givenLocale(tag, overrides?)` takes a BCP-47 tag and returns a `Promise<LocaleDocument>`.
  - It builds a locale with `makeLocale({ tag, name: tag, nativeName: tag, ...overrides })` and saves it with `localeRepository.create`.
  - `name` and `nativeName` are set to the tag, for tests where the display name isn't under test.
  - `overrides` accepts only `{ active?: boolean }`. It exists so a test can create a locale that is present but not active, for example to check that a disabled locale is skipped.

## Relationships
- `src/modules/locales/factories.ts` supplies `makeLocale`, the pure builder.
- `src/modules/locales/repository.ts` supplies `localeRepository`, whose `create` does the persisting.
- `src/modules/locales/model.ts` supplies the `LocaleDocument` type, which is the return type.
- The listed test suites are its consumers:
  - Locale module integration tests: `manifest-visibility` and `translations-core`.
  - Top-level contract and integration tests: request contract, conditional writes, draft-language leak and preview, export note translations, image ACL, language negotiation, language-neutral routes, translation resolution and upload claim.

## Notes
- Because the spread comes last, `overrides` wins over the defaults. In practice only `active` is allowed by the type.
- Importing this file touches the database. Pure, non-persisting tests should use `makeLocale` from the module's `factories.ts` directly.
