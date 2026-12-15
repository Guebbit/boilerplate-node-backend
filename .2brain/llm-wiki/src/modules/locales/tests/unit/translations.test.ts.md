---
source: src/modules/locales/tests/unit/translations.test.ts
source_sha256: d4a16b9bd8708ff10b3ca2b286f1cd034149d85406b7343e7d0fcd05808b2de5
context_sha256: 580443921f310eb8dabb75d72c699bb1a5c4da78c9e89145b87c005e3c67b9a5
generated_at: 2026-12-14T11:57:06.253343+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/locales/tests/unit/translations.test.ts

## Purpose
Unit tests for `deriveSourceDigest`, the pure part of the translation write path. Anything that touches the `locales`/`translations` collections or the registry is deliberately left out. It is covered by the module's Mongo-driven integration suite, which uses a product as the translatable entity.

## Key elements
- `describe('deriveSourceDigest')` holds four tests of the digest's behavior:
  - **Key order:** `{ title, description }` and `{ description, title }` give the same digest.
  - **Value change:** editing a value (`'Cuccia'` to `'Cuccia grande'`) gives a different digest.
  - **Key added:** adding a key changes the digest, even when its value is an empty string.
  - **Determinism:** two calls with identical content, one passed as a spread copy, give the same digest.

## Relationships
- Imports `deriveSourceDigest` from `src/modules/locales/repository.ts` (via `../../repository`). That function is the only code under test.

## Notes
- The tests pin down these properties of the digest: it ignores key order, and it is sensitive to values and to the set of keys.
- The tests only compare digests with `toBe` and `not.toBe`. They don't assert the digest's format or any specific value.
