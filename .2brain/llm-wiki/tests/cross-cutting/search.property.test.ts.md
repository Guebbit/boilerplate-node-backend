---
source: tests/cross-cutting/search.property.test.ts
source_sha256: 6444423d826737f1dda576e4bc3994e6c8bd13f9fa33ac00c261912490f054bb
context_sha256: 231bde0e0bc6c95446a96d8361b693e27ab15e66f39c0dffeff0a19f8aa3e1da
generated_at: 2026-12-14T08:33:07.173709+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/cross-cutting/search.property.test.ts

## Purpose
Property-based tests (using `fast-check`) for two security-relevant pieces of `src/infrastructure/persistence/search.ts`: `escapeRegex`, a denial-of-service control that stops user text from reaching MongoDB's `$regex` as a pattern, and `normalizePagination`, which must never produce a skip Mongo cannot use. Both are tested as claims about every input, not just hand-picked examples.

## Key elements
- `RUN`: shared fast-check settings (fixed seed `20_260_809`, 300 runs, `endOnFailure`) so failures replay.
- `requestValue()`: arbitrary for pagination fields (`anything`, integers, strings, `undefined`). It is deliberately wide because `page`/`pageSize` are typed `unknown` and may arrive as arrays or arbitrary JSON.
- `describe('escapeRegex')`:
  - the output always compiles with `new RegExp`;
  - the escaped pattern matches its own input;
  - strings made only of metacharacters match themselves but not unrelated text;
  - alphanumeric/space text is returned unchanged (no over-escaping);
  - escaping twice breaks matching (not idempotent), so it must be applied exactly once.
- `describe('addTextFilter / addRegexFilter')`:
  - any text yields only compilable `$regex` values;
  - empty or whitespace-only input adds nothing to the `where` object;
  - `addTextFilter` produces one `$or` clause per searched field.
- `describe('normalizePagination')`:
  - for any input, `skip` is never NaN or negative, `page >= 1`, and `pageSize > 0`;
  - `skip === (page - 1) * pageSize` for valid inputs;
  - page 1 gives skip 0;
  - `buildPaginatedMeta(normalizePagination({}), 0).totalPages` is 0.

## Relationships
Imports `addRegexFilter`, `addTextFilter`, `buildPaginatedMeta`, `escapeRegex` and `normalizePagination` from `@infrastructure/persistence/search` (`src/infrastructure/persistence/search.ts`), the only module under test.

## Notes
- Scope split: per the header comment, other suites own the named per-metacharacter cases, the timing assertion (a property cannot measure time) and the `1.5` vs `1x5` case. This file owns totality over arbitrary input, generated combinations, and non-idempotence. Check those suites before adding a case, because a static mutant replays the whole suite.
- The escape tests check behavior through the real regex engine rather than the escaped string's shape.
- The metacharacter generator is built from `fc.array(fc.constantFrom(...))` instead of a character-alphabet helper, because that helper's name has changed between fast-check major versions. ESLint disable comments cover the string spread and the `stringMatching` regex that cannot use the `i` flag.
- The first assertion in the "never yields a skip" test, `Number.isInteger(skip) || skip >= 0`, is weaker than the assertions after it.
- A counterexample should be written back as an example along with its seed.
