---
source: tests/unit/infrastructure/config/boolean-words.test.ts
source_sha256: f0a69cf4bbfde18abbf8c8e9b665defedae6a6636be31711f3415492c350bbfa
context_sha256: 5806320cd536cd55fa0767bc28ff91c97c10a970bca8e8a3b9fb70f21386b4d7
generated_at: 2026-12-14T13:44:39.001663+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/config/boolean-words.test.ts

## Purpose
Unit tests for `parseBooleanWord`, the shared vocabulary for reading a switch from an environment variable, query string or form field. The tests pin down that all of these sources spell "on" and "off" the same way. They also pin down that a word outside the vocabulary is reported as "not a switch" instead of a guessed value.

## Key elements
- **`parseBooleanWord` "on" cases**: `'1'`, `'true'`, `'TRUE'`, `'yes'`, `'on'` and `' true '` all return `true`. Matching ignores case and surrounding whitespace.
- **`parseBooleanWord` "off" cases**: `'0'`, `'false'`, `'FALSE'`, `'no'`, `'off'` and `' 0 '` all return `false`.
- **Non-switch cases**: `''`, `'  '`, `'maybe'`, `'constructor'` and `'__proto__'` are all asserted with `toBeUndefined()`. The last two show that prototype property names are not mistaken for words.
- **Exported-lists test**: every word in `TRUTHY_WORDS` must parse to `true`, and every word in `FALSY_WORDS` must parse to `false`. This keeps the exported lists and the decoder in agreement.

## Relationships
- Imports `FALSY_WORDS`, `TRUTHY_WORDS` and `parseBooleanWord` from `@infrastructure/config/fields` (`src/infrastructure/config/fields.ts`), which is the only module under test.
- The last test's description says the word lists are exposed "for the config fields to share". The lists are therefore meant to be reused by the config field definitions in that module.

## Notes
- The tests use `it.each` with `%p` formatting, so each word appears in the test name.
- The words are not tested for `null` or non-string inputs. Only strings are covered.
