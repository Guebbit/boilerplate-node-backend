---
source: tests/cross-cutting/locale-parity.test.ts
source_sha256: f59cec456a7e1b5bf5d57b4cefe3b20603e8e76b19bcfb6e4616a0f475eae1ca
context_sha256: 69b6d78e65624b5c2d542bc8c861ae955e28064814a96c54dba2217a1bcf252e
generated_at: 2026-12-14T08:29:55.671362+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/cross-cutting/locale-parity.test.ts

## Purpose
A cross-cutting test that asserts every supported language declares exactly the same dictionary keys, across the shared locale file and every module's locale files merged together. A missing translation would otherwise reach users as a raw key in the wrong language. It checks the deployed, boot-time static files (tier 1) only. It does not check the database-backed locales served by `src/modules/locales`, whose completeness is reported separately via `entryCount` in `GET /locales`.

## Key elements
- `flattenKeys(dictionary, prefix)`: recursively flattens a nested dictionary into sorted, dot-joined leaf keys.
- `supported`: the result of `listSupportedLocales()`, so the set of languages is discovered rather than hardcoded as `en`/`it`.
- `reference` / `others`: the first supported locale (fallback `'en'`) is the reference, and the remaining locales are compared against it. One reference is enough because equality is symmetric, and pairwise comparison would report each defect repeatedly.
- `referenceKeys`: the flattened keys of the reference locale's merged dictionary.
- Tests in `describe('locale files')`:
  - Canary: `supported.length` must be greater than 1, so the parity cases cannot pass with nothing to compare.
  - `it.each(others)`: each other locale's flattened keys must equal `referenceKeys`.
  - Canary: `referenceKeys.length` must be greater than 20, which shows the module merge ran and not just the shared dictionary.

## Relationships
- Imports `listSupportedLocales` and `readLocaleDictionary` from `@infrastructure/i18n`, the barrel in `src/infrastructure/i18n/index.ts`. The `catalog.ts` neighbor is not imported directly.
- The header comment refers to `registerLocaleDirectories`, whose absence would leave only the shared keys merged. The test relies on that registration having happened and does not call it itself.
- The header names `NODE_SUPPORTED_LOCALES` as narrowing the supported set, and the test follows it automatically.

## Notes
- Adding or removing a language needs no test edit.
- Per-module message copy is covered by each module's own `validation-messages` spec, not here.
- Both canaries guard against vacuous passes: a single locale yields zero `it.each` cases, and a missing module merge leaves the shared half as the only thing compared.
