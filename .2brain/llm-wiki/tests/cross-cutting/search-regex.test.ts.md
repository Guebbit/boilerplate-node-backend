---
source: tests/cross-cutting/search-regex.test.ts
source_sha256: 9897f0f294f2e9f31268c031537d2ac3a2bd24dab6cab3c4d290f07f348fbe25
context_sha256: 231bde0e0bc6c95446a96d8361b693e27ab15e66f39c0dffeff0a19f8aa3e1da
generated_at: 2026-12-25T00:45:09.179193+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/cross-cutting/search-regex.test.ts

## Purpose
Example-based tests for the helpers that turn client search text into MongoDB `$regex` filters. Unescaped input is a denial-of-service risk on public, unauthenticated endpoints (`POST /products/search`, `GET /products?text=`) because catastrophic-backtracking patterns run server-side against every candidate document. It is also a correctness risk: metacharacters change what a search matches, and a lone `(` becomes a 500. The file also covers a NUL-byte 500 that fuzz testing found.

## Key elements
- **`escapeRegex` tests**
  - Each metacharacter in the `METACHARACTERS` list, run through `it.each`, must match itself once escaped.
  - `(a+)+$` must escape to exactly `\(a\+\)\+\$`. The test checks the structure instead of timing it, so it can't fail on a slow CI runner.
  - `50% (off)` and `1.5` must match as literal text.
- **"the filters that reach MongoDB" tests**
  - `addTextFilter` must escape the pattern in every field of its `$or` clause.
  - `addRegexFilter` must escape a single-field filter (`.*` becomes `\.\*`).
  - `undefined`, `null`, `''` and whitespace-only values must add nothing to `where`.
- **"control characters" tests**
  - `toSearchPattern` strips NUL from text and keeps the rest (`shoes\0` becomes `shoes`).
  - A term made only of control characters (NUL, bell, backspace, escape, DEL) returns `undefined`, not `''`, because `$regex: ''` would match every document.
  - Both filter helpers add no filter at all for such a term.
  - Stripping and escaping compose: `(a+)+$\0` becomes `\(a\+\)\+\$`.

## Relationships
Imports `addRegexFilter`, `addTextFilter`, `escapeRegex` and `toSearchPattern` from `@infrastructure/persistence/search` (`src/infrastructure/persistence/search.ts`), which is the only code under test.

## Notes
- The NUL strip is a separate step from escaping. A NUL isn't a metacharacter, and MongoDB rejects it because it compiles the pattern as a C string.
- The NUL bug was found by `test:fuzz` with `RANDOM_DATA_SEED=108919307`. It affected `tag`, `category` and `text`.
- The universal claim that `escapeRegex` escapes any input is left to `search.property.test.ts`. This file only gives hand-picked examples.
