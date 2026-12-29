---
source: src/modules/account/cases/code-normalization.cases.yaml
source_sha256: 144098a08a0b057c88625646e4a72c8be78769d6031aa9511b5b4351b3371394
context_sha256: 1db6f1e92515af6467e76d17917651897685b578d8c480dda6db78731674b2a0
generated_at: 2026-12-29T06:16:12.024723+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/cases/code-normalization.cases.yaml

## Purpose
A data-only fixture of test cases that defines how a code typed into a two-factor authentication field is normalized. The rule, stated in the file header, is to keep letters and digits only, lowercased, because spaces, dashes and capitals are how people read and copy codes. Each case pairs a raw `code` input with the expected `cleaned` output, so any implementation can be checked against the same rule.

## Key elements
- `cases`: the top-level list. Each entry has three fields:
  - `name`: a description of the scenario.
  - `code`: the raw input string.
  - `cleaned`: the expected normalized output.
- Covered scenarios:
  - Whitespace: an inner space (`'123 456'` → `'123456'`) and surrounding whitespace including a newline (`"  123456 \n"`).
  - Separators: dashes (`'123-456'`) and punctuation (`'12.34/56'` → `'123456'`).
  - Case: capitals fold to lower case (`ABCDEF0123` → `abcdef0123`).
  - Backup codes: capitals with a space (`'A1B2C 3D4E5'`) and dash-grouped codes (`'a1b2-c3d4-e5'`) both clean to `a1b2c3d4e5`.
  - Already-clean input (`a1b2c3d4e5`) is unchanged.
  - Nothing usable: `' - '` cleans to `''`.
  - Non-ASCII digits: `'12٣456'` (contains an Arabic-Indic digit) → `'12456'`.

## Relationships
None. The graph shows no neighbors. The file does not reference any code, and the YAML doesn't name a consumer.

## Notes
- The header says the rule is the "one way every door agrees on", so the same cases presumably apply to every entry point that accepts a code. The file doesn't say which ones.
- A non-ASCII digit is removed, never converted to its ASCII equivalent. In the example, `٣` disappears instead of becoming `3`.
- An input with no letters or digits normalizes to an empty string, not an error or null.
- Some `code` values are quoted and some are not, such as `ABCDEF0123`. `"  123456 \n"` uses double quotes so the `\n` is read as a newline escape.
