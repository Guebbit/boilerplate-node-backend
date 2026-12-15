---
source: tests/support/ids.ts
source_sha256: 28372ab68003db0551cf91165f07d8f2d467bd97f969f6571cb94ac87eeb72ec
context_sha256: cf33cc9b74bbee966781ef9304374660333057ccae9cf539150d89760b5fa718
generated_at: 2026-12-14T13:27:21.975362+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/ids.ts

## Purpose
Provides a shared test constant for a "not found" identifier. `MISSING_ID` is a syntactically valid ObjectId that no fixture seeds. Tests can look up a nonexistent document without asserting on the absence of a real one, which a sibling test might later create by accident.

## Key elements
- `MISSING_ID`: `'f'.repeat(24)`, a 24-character string of all `f`s. It is valid ObjectId-shaped hex. It is meant for `findById`, `removeById`, and route-param lookups that should miss.

## Relationships
The listed neighbors are test files that depend on this module. They cover account, locales, and notes contract and integration tests, plus the shared `tests/contract` and `tests/integration` suites (ownership, write methods, bad bodies). They import `MISSING_ID` for their not-found cases. The file has no imports of its own.

## Notes
- The all-`f` value is chosen on purpose. It looks obviously fake at a glance, unlike a random hex string that could pass for a real example id.
- The id is valid in format, so a lookup with it should reach the "not found" path. It should not be rejected as a malformed id.
