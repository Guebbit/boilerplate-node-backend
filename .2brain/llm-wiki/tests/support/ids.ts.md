---
source: tests/support/ids.ts
source_sha256: 28372ab68003db0551cf91165f07d8f2d467bd97f969f6571cb94ac87eeb72ec
context_sha256: 5f2efcc793ffb7883e39179fc990627c2c8bf05a7ea5939e076121664e406264
generated_at: 2026-12-29T06:43:57.552788+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/ids.ts

## Purpose
Provides a shared test constant for a syntactically valid but never-seeded ObjectId. Tests use it for "not found" cases, so they don't have to assert that a real document is absent. A sibling test could create that document and start colliding with the assertion.

## Key elements
- `MISSING_ID`: a 24-character string of all `f`s (`'f'.repeat(24)`). It is a well-formed ObjectId that no fixture seeds. The repeated `f`s make it obviously fake, unlike a hex string that could pass for a real example id.

## Relationships
The neighbor files are the contract and integration tests under `src/modules/account`, `locales` and `notes`, plus `tests/contract` and `tests/integration`. They are the files linked to this module in the dependency graph. Their intended use is `findById`, `removeById` and route-param lookups that should miss. The file has no imports of its own.

## Notes
- Because the id is well-formed, it passes ObjectId format validation. It exercises the true "not found" path, not a malformed-id rejection.
- Never seed a fixture with this id, or the not-found cases stop being reliable.
