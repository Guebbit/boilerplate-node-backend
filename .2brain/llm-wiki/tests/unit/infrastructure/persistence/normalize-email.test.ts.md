---
source: tests/unit/infrastructure/persistence/normalize-email.test.ts
source_sha256: 6fd17dbb0d5b3ffce08700eb21c1bcbf2db018f9c2db1490eecf2dfd165c890f
context_sha256: 696fe32659dc4b16babd079a3cd185a2b0bb749034309f3abecf527c65a8e4bd
generated_at: 2026-12-24T23:42:37.071781+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/persistence/normalize-email.test.ts

## Purpose
Unit tests for the `normalizeEmail` function. They pin down its basic contract: trim surrounding whitespace, lowercase the address, and leave an already-normalized address unchanged.

## Key elements
- `describe('normalizeEmail')`: the only test suite in the file.
- Test "trims surrounding whitespace and lowercases the address": asserts `normalizeEmail('  Ada@Example.com  ')` returns `'ada@example.com'`.
- Test "is idempotent on an already-normalized address": asserts `normalizeEmail('ada@example.com')` returns `'ada@example.com'`.

## Relationships
- Imports `normalizeEmail` from `@infrastructure/persistence/normalize-email`, which resolves to `src/infrastructure/persistence/normalize-email.ts`. That module is the only code under test.

## Notes
- `describe`, `it` and `expect` are used without being imported, so the test runner must provide them as globals (Jest-style).
- The file covers only two cases. It has no tests for empty strings, internal whitespace, invalid addresses or non-string input.
- The `@infrastructure` path alias must be configured for the test runner.
