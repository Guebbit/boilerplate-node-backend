---
source: shared/cases/env-booleans.cases.yaml
source_sha256: 457aaeca2cafb993cf2c6361d2c8f14e4a3843f5ecfc746b6d547eaf7c94f46d
context_sha256: 1db6f1e92515af6467e76d17917651897685b578d8c480dda6db78731674b2a0
generated_at: 2026-12-24T23:36:21.007345+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/cases/env-booleans.cases.yaml

## Purpose
A shared, data-driven set of test cases that defines how a single word is read as a boolean in an environment variable, a query string or a form field. Matching is trimmed and case-insensitive. A word that isn't a boolean word is `invalid`. The file's comments give the reason: an env value that is set but wrong is a boot error, never a silent default.

## Key elements
The top-level `cases` list holds entries of the form `{ name, word, expect }`. `expect` is `true`, `false` or `invalid`.

- **On-words (`true`):** `1`, `true`, `yes`, `on`. Mixed case such as `TrUe` and `YES` also counts as on. Surrounding whitespace is trimmed, so `"  On \t"` is on.
- **Off-words (`false`):** `0`, `false`, `no`, `off`. Case is ignored (`FALSE`), and surrounding whitespace is trimmed (`' No '`).
- **Invalid:**
  - An empty string and a blanks-only string.
  - Single-letter abbreviations `y`, `n` and `t`.
  - Numbers other than 0 and 1 (`2`, `-1`).
  - `enabled`, `null`, and the typo `truee`, which is not guessed at.
  - Inherited object keys `constructor` and `__proto__`, which must not be treated as words.

## Relationships
No graph neighbors. The file contains only data. It doesn't reference or import anything in the visible content. Its `shared/cases` location suggests it is meant to be read by test code in more than one place, but the file itself doesn't show which.

## Notes
- The comment says a blank value counts as unset one layer above this parser. The blank cases here (`''` and `'   '`) therefore only pin down the word-level result of `invalid`.
- The `constructor` and `__proto__` cases guard against implementations that look words up in a plain object or map. A lookup like that could match inherited properties.
- The accepted vocabulary is deliberately narrow. Adding a word means adding a case here and changing every implementation that consumes this file.
