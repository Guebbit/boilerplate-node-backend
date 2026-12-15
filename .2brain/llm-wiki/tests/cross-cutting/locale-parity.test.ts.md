---
source: tests/cross-cutting/locale-parity.test.ts
source_sha256: f59cec456a7e1b5bf5d57b4cefe3b20603e8e76b19bcfb6e4616a0f475eae1ca
context_sha256: 69b6d78e65624b5c2d542bc8c861ae955e28064814a96c54dba2217a1bcf252e
generated_at: 2026-12-14T12:57:22.512025+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/cross-cutting/locale-parity.test.ts

## Purpose
A cross-cutting test asserting that every supported language declares exactly the same translation keys. It checks the merged dictionaries (the shared file plus every module's locale files), so a module that ships a file for one language but not another fails, and so does a shared key translated in only one language. A missing key would otherwise reach users as the raw key in the wrong language.

## Key elements
- `flattenKeys(dictionary, prefix)`: recursively collects every leaf key of a nested dictionary, dot-joined and sorted.
- `supported`: the result of `listSupportedLocales()`.
- `reference` / `others`: the first supported locale (falling back to `'en'`) is the reference. The rest are compared against it. Comparing against one reference is enough because parity is symmetric, and pairwise comparison would report the same defect several times.
- `referenceKeys`: the flattened keys of the reference locale's dictionary.
- Tests in `describe('locale files')`:
  - Canary: `supported.length` must be greater than 1, otherwise `it.each` would run zero cases and the file would pass while checking nothing.
  - `it.each(others)`: each other locale's flattened keys must `toEqual` the reference keys.
  - Canary: `referenceKeys.length` must be greater than 20. This proves the module merge ran, since the shared half alone would still show parity.

## Relationships
- Imports `listSupportedLocales` and `readLocaleDictionary` from `@infrastructure/i18n` (`src/infrastructure/i18n/index.ts`). That barrel's backing code, including `catalog.ts`, is the only dependency. The test reads the same deployed locale files that are loaded at boot.
- The merge canary refers to `registerLocaleDirectories`. The test does not call it, so the merge must already have happened when the test runs.

## Notes
- The locale list is never hard-coded. A language added later is covered automatically. A removed one stops being asserted. Narrowing the set with `NODE_SUPPORTED_LOCALES` keeps the test correct.
- The test covers static, build-time parity of the deployed files only. It deliberately does not cover the database rows served by `src/modules/locales`. Completeness there is `entryCount` in `GET /locales`, and conflating the two would fail repos that don't own the translation.
- Per-module copy is tested by each module's own `validation-messages` spec, not here.
