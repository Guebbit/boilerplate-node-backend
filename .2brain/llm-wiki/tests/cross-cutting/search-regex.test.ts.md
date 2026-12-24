---
source: tests/cross-cutting/search-regex.test.ts
source_sha256: 9897f0f294f2e9f31268c031537d2ac3a2bd24dab6cab3c4d290f07f348fbe25
context_sha256: 231bde0e0bc6c95446a96d8361b693e27ab15e66f39c0dffeff0a19f8aa3e1da
generated_at: 2026-12-24T23:36:12.437592+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/cross-cutting/search-regex.test.ts

## Purpose
Unit tests guarding the search helpers that turn client text into MongoDB `$regex` filters. Unescaped input is a denial-of-service risk on public, unauthenticated endpoints (`POST /products/search`, `GET /products?text=`) through catastrophic backtracking. It also causes correctness failures: `.` matches everything, and a lone `(` becomes a 500. The file also covers a NUL-byte bug that caused a 500 on a public endpoint. It was found by `test:fuzz` with seed `RANDOM_DATA_SEED=108919307`.

## Key elements
- **`escapeRegex` tests**
  - Every metacharacter in the `METACHARACTERS` list (`. * + ? ^ $ ( ) [ ] { } | \`) matches itself once escaped.
  - The pattern `(a+)+$` is asserted to come back as `\(a\+\)\+\$`. This is a structural check, not a timing check. It still matches the literal text, and it doesn't match `'a'×40 + '!'`.
  - Literal matching: `50% (off)` matches itself, and `1.5` does not match `1x5`.
- **"the filters that reach MongoDB"**
  - `addTextFilter` escapes the pattern in every `$or` clause across the given fields.
  - `addRegexFilter` escapes a single field (`.*` becomes `\.\*`).
  - `undefined`, `null`, `''` and whitespace-only values add no filter.
- **"control characters"** (`toSearchPattern`)
  - NULs are stripped while the rest of the term is kept (`shoes\0` becomes `shoes`).
  - A term made only of control characters (NUL, bell, backspace, escape, DEL) returns `undefined`, not `''`. `$regex: ''` would match every document and invert the filter.
  - A NUL-only term makes `addTextFilter` and `addRegexFilter` drop the filter entirely, so `where` stays `{}`.
  - Stripping and escaping compose: `(a+)+$\0` becomes `\(a\+\)\+\$`.

## Relationships
Imports `addRegexFilter`, `addTextFilter`, `escapeRegex` and `toSearchPattern` from `src/infrastructure/persistence/search.ts` (via the `@infrastructure/persistence/search` alias). All tests exercise those functions directly. They build plain `where` objects and don't touch a database.

## Notes
- A comment says the general claim "escapes whatever it is given" belongs in `search.property.test.ts`, where it is generated over arbitrary input. This file only holds hand-picked examples.
- Stripping NULs is a separate step from escaping, because a NUL is not a metacharacter. It is a byte the pattern language can't hold.
- Dropping a whole term that contains a NUL would turn a valid search into "everything", so only the NULs are removed.
- The backtracking test deliberately avoids wall-clock thresholds, which would be flaky on loaded CI runners.
