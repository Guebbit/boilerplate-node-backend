---
source: tests/cross-cutting/search.property.test.ts
source_sha256: 6444423d826737f1dda576e4bc3994e6c8bd13f9fa33ac00c261912490f054bb
context_sha256: 231bde0e0bc6c95446a96d8361b693e27ab15e66f39c0dffeff0a19f8aa3e1da
generated_at: 2026-12-14T13:01:42.136335+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/cross-cutting/search.property.test.ts

## Purpose
Property-based tests (using `fast-check`) for two security-relevant pieces of `src/infrastructure/persistence/search.ts`: `escapeRegex` and `normalizePagination`. `escapeRegex` guards against regex denial-of-service from user text in MongoDB `$regex` on public search endpoints (`POST /products/search`, `GET /products?text=`). `normalizePagination` must never produce a skip Mongo can't use, since that would be a driver error and a 500. Both are claims about every input, so they are stated as properties.

## Key elements
- `RUN`: shared fast-check settings with a fixed seed (`20_260_809`), 300 runs and `endOnFailure: true`, so failures replay deterministically.
- `requestValue()`: arbitrary mixing `fc.anything()`, integers, strings and `undefined`. It is deliberately as wide as the `unknown` pagination fields, because repeated query keys arrive as arrays and JSON bodies can hold anything.
- `describe('escapeRegex')` properties:
  - The escaped string always compiles with `new RegExp`.
  - The escaped pattern matches its own input.
  - Strings built from the metacharacter alphabet match themselves but not unrelated text.
  - Alphanumeric and space text is returned unchanged.
  - A single example shows `escapeRegex` is not idempotent, so it must be applied exactly once.
- `describe('addTextFilter / addRegexFilter')` properties:
  - No generated `$or` clause holds an uncompilable `$regex`.
  - Empty or whitespace-only input adds nothing to the filter.
  - `addTextFilter` produces one clause per searched field.
- `describe('normalizePagination')` properties:
  - For any input, `skip >= 0`, `skip` is not `NaN`, `page >= 1` and `pageSize > 0`.
  - `skip === (page - 1) * pageSize` for valid inputs.
  - Page 1 gives skip 0.
  - `buildPaginatedMeta(normalizePagination({}), 0).totalPages` is 0.

## Relationships
Imports `addRegexFilter`, `addTextFilter`, `buildPaginatedMeta`, `escapeRegex` and `normalizePagination` from `@infrastructure/persistence/search` (`src/infrastructure/persistence/search.ts`). That module is the only code under test.

## Notes
- The header comment says that named per-metacharacter cases, the timing assertion and the `1.5` vs `1x5` case live in other test files. This file owns totality over arbitrary input, generated combinations, and the non-idempotence of `escapeRegex`. Check those files before adding a case, because a static mutant replays the whole suite.
- The metacharacter test builds strings from an array of characters, not an alphabet helper. The helper's name has changed between fast-check major versions, and the array form works with any of them.
- The alphanumeric test uses `fc.stringMatching` without the `i` flag, which fast-check rejects. An eslint disable comment covers the resulting lint rule.
- The first `normalizePagination` assertion, `Number.isInteger(skip) || skip >= 0`, is redundant next to the following assertions.
- A counterexample is meant to be written back as an example together with its seed.
