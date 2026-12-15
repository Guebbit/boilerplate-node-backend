---
source: tests/cross-cutting/search-regex.test.ts
source_sha256: 2f55441d249006a66531290db871ee2c7f3b336ccca8abd0bf52a84c1a6d244d
context_sha256: 231bde0e0bc6c95446a96d8361b693e27ab15e66f39c0dffeff0a19f8aa3e1da
generated_at: 2026-12-14T13:01:25.727713+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/cross-cutting/search-regex.test.ts

## Purpose
Unit tests guarding the search helpers that turn client text into MongoDB `$regex` filters. Unescaped input is a remote DoS risk on public endpoints (`POST /products/search`, `GET /products?text=`) through catastrophic backtracking. It also causes correctness bugs: `.` matches everything, and a lone `(` becomes a 500. A separate section covers control characters, where a NUL byte caused a 500 found by `test:fuzz`.

## Key elements
- **`escapeRegex` tests**
  - Each of 14 metacharacters is escaped so it matches itself.
  - Ordinary text is left unchanged.
  - `(a+)+$` becomes `\(a\+\)\+\$`. This is asserted structurally, not with a timing threshold, to avoid flaky CI.
  - Literal inputs such as `50% (off)` match themselves, and `1.5` does not match `1x5`.
- **"the filters that reach MongoDB"**
  - `addTextFilter` escapes the pattern in every `$or` clause.
  - `addRegexFilter` escapes a single field, so `.*` becomes `\.\*`.
  - Both add nothing for `undefined`, `null`, `''` and whitespace-only values.
- **"control characters"**
  - `toSearchPattern` strips NUL from a term but keeps the rest (`shoes\0` becomes `shoes`).
  - A term made only of NUL, bell, backspace, escape or DEL returns `undefined`, not `''`, because `$regex: ''` would match every document.
  - Such a term adds no filter on either the text path or the single-field path.
  - Stripping and escaping compose.

## Relationships
Imports `addRegexFilter`, `addTextFilter`, `escapeRegex` and `toSearchPattern` from `@infrastructure/persistence/search` (`src/infrastructure/persistence/search.ts`), which is the only module under test.

## Notes
- Filters are built on plain `Record<string, unknown>` where-objects. The tests inspect `$or` and `$regex` directly.
- The strip is deliberately separate from escaping. A NUL is not a metacharacter but a byte the pattern language cannot hold.
- The fuzz failure was reproduced with `RANDOM_DATA_SEED=108919307`. It affected `tag`, `category` and `text`.
- A blank-after-strip term must drop the filter. It must not match nothing or match everything.
- A comment in the file says the general "escapes whatever it is given" claim belongs in a separate generated-input property test, not in these hand-picked examples.
