---
source: tests/unit/infrastructure/config/boolean-words.test.ts
source_sha256: f0a69cf4bbfde18abbf8c8e9b665defedae6a6636be31711f3415492c350bbfa
context_sha256: 5806320cd536cd55fa0767bc28ff91c97c10a970bca8e8a3b9fb70f21386b4d7
generated_at: 2026-12-14T09:02:13.656733+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/config/boolean-words.test.ts

## Purpose
Unit tests for `parseBooleanWord` and the word lists in `src/infrastructure/config/fields.ts`. They pin down the single vocabulary used to spell a switch "on" or "off" (environment variable, query string, form field). Any word outside that vocabulary must come back as "not a switch" instead of a guess.

## Key elements
- **"reads %p as on"**: `it.each` over `'1'`, `'true'`, `'TRUE'`, `'yes'`, `'on'` and `' true '`. Each must return `true`.
- **"reads %p as off"**: `it.each` over `'0'`, `'false'`, `'FALSE'`, `'no'`, `'off'` and `' 0 '`. Each must return `false`.
- **"says %p is not a switch, prototype names included"**: `it.each` over `''`, `'  '`, `'maybe'`, `'constructor'` and `'__proto__'`. Each is asserted with `toBeUndefined()`.
- **"exposes the same words it decodes"**: checks that every word in `TRUTHY_WORDS` parses to `true` and every word in `FALSY_WORDS` parses to `false`.

## Relationships
- Imports `FALSY_WORDS`, `TRUTHY_WORDS` and `parseBooleanWord` from `@infrastructure/config/fields` (`src/infrastructure/config/fields.ts`), the only module under test.
- The last test describes the exported word lists as shared with the config fields. It keeps those lists consistent with the parser.

## Notes
- Matching is case-insensitive and ignores surrounding whitespace, per the `'TRUE'`, `' true '` and `' 0 '` cases.
- Empty and whitespace-only strings are "not a switch" (an undefined result), not `false`.
- `'constructor'` and `'__proto__'` are tested so that object-prototype property names are never mistaken for valid words. This suggests the lookup could otherwise be vulnerable to prototype keys, but the file doesn't show the implementation.
