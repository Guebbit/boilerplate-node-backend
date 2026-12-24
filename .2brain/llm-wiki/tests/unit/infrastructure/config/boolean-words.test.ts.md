---
source: tests/unit/infrastructure/config/boolean-words.test.ts
source_sha256: e6e659b0c874bae594f7a869ffc1876f1d0ae3a8c934f2e058ed178850b7a54c
context_sha256: 5806320cd536cd55fa0767bc28ff91c97c10a970bca8e8a3b9fb70f21386b4d7
generated_at: 2026-12-24T23:40:51.715928+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/config/boolean-words.test.ts

## Purpose
A small unit test that checks the word lists exported by `src/infrastructure/config/fields.ts`. These lists are the shared vocabulary for switch values: an environment variable, a query string and a form field all spell "on" and "off" the same way. The test makes sure the lists the config fields share match what the parser actually decodes.

## Key elements
- `describe('parseBooleanWord')` has a single test, "exposes the same words it decodes, for the config fields to share".
- That test asserts that every entry in `TRUTHY_WORDS` makes `parseBooleanWord` return `true`.
- It also asserts that every entry in `FALSY_WORDS` makes `parseBooleanWord` return `false`.

## Relationships
- It imports `FALSY_WORDS`, `TRUTHY_WORDS` and `parseBooleanWord` from `@infrastructure/config/fields`, which resolves to `src/infrastructure/config/fields.ts`. That module is the only thing under test.

## Notes
- The test only checks that the exported lists agree with the parser. It doesn't check that the parser rejects other words, and it doesn't check that the lists are complete. Its header comment says the rest of the vocabulary is covered by `tests/cross-cutting/env-booleans-conformance.test.ts`.
- Because it uses `every`, an empty list would pass without complaint.
- The `describe`/`it`/`expect` calls are used as globals and aren't imported.
