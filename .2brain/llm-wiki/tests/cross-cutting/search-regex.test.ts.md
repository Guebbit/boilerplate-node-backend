---
source: tests/cross-cutting/search-regex.test.ts
source_sha256: 2f55441d249006a66531290db871ee2c7f3b336ccca8abd0bf52a84c1a6d244d
context_sha256: 231bde0e0bc6c95446a96d8361b693e27ab15e66f39c0dffeff0a19f8aa3e1da
generated_at: 2026-12-14T08:32:53.766924+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/cross-cutting/search-regex.test.ts

## Purpose
Example-based tests for the helpers that turn client-supplied search text into MongoDB `$regex` patterns. Unescaped, that text is a remote denial-of-service risk on public endpoints (`POST /products/search`, `GET /products?text=`) through catastrophic backtracking. It is also a correctness bug: `.`, `^` and a lone `(` change the match or raise a 500. The file pins the escaping and control-character stripping behaviour.

## Key elements
- **`METACHARACTERS`**: the list of regex-special characters (`. * + ? ^ $ ( ) [ ] { } | \`). It drives a parameterised test.
- **`describe('escapeRegex')`**:
  - Each metacharacter, once escaped, matches itself.
  - Ordinary text is unchanged.
  - `(a+)+$` becomes `\(a\+\)\+\$`. This is asserted structurally rather than with a timing threshold, which would be flaky on a loaded CI runner.
  - Literal inputs such as `50% (off)` match as typed, and `1.5` does not match `1x5`.
- **`describe('the filters that reach MongoDB')`**:
  - `addTextFilter` escapes the pattern in every `$or` field clause.
  - `addRegexFilter` escapes a single field (`.*` becomes `\.\*`).
  - `undefined`, `null`, `''` and whitespace-only values add nothing to `where`.
- **`describe('control characters')`**:
  - `toSearchPattern` strips NUL (`shoes\0` becomes `shoes`).
  - A term consisting only of NUL, bell, backspace, escape or DEL returns `undefined`, not `''`. An empty `$regex` matches every document, so `''` would invert the filter instead of dropping it.
  - A NUL-only term leaves `where` as `{}` through both `addTextFilter` and `addRegexFilter`.
  - Stripping and escaping compose: `(a+)+$` followed by a NUL becomes `\(a\+\)\+\$`.

## Relationships
Imports `addRegexFilter`, `addTextFilter`, `escapeRegex` and `toSearchPattern` from `src/infrastructure/persistence/search.ts` (via the `@infrastructure/persistence/search` alias). That module is the only unit under test.

## Notes
- The NUL case came from `test:fuzz` with seed `RANDOM_DATA_SEED=108919307`, which produced a 500 on `tag`, `category` and `text`. Stripping is a separate step from escaping because a NUL is not a metacharacter. MongoDB compiles the pattern as a C string and rejects it.
- The generalised claim that `escapeRegex` escapes any input is deliberately left to `search.property.test.ts`. This file holds only hand-picked examples.
