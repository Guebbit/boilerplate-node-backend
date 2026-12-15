---
source: src/modules/account/cases/code-normalization.cases.yaml
source_sha256: 144098a08a0b057c88625646e4a72c8be78769d6031aa9511b5b4351b3371394
context_sha256: 699b758acf02892b61a2d0b5439c2482329026876552e52701e003f22782b2fa
generated_at: 2026-12-14T11:10:12.700312+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/cases/code-normalization.cases.yaml

## Purpose
A declarative table of test cases for normalizing a code typed into a two-factor field. The normalization rule, stated in the header comment, is: keep letters and digits only, in lower case. Spaces, dashes and capitals are how people read and copy a code, so they are stripped or folded. Anything else, including non-ASCII digits, is removed and never folded into an ASCII digit. The comment describes this as "the one way every door agrees on", so the cases serve as a shared reference for each entry point.

## Key elements
- `cases:` is a list of entries. Each has a `name` (description), a `code` (raw input) and a `cleaned` (expected output).
- Whitespace and separators:
  - `123 456` becomes `123456`.
  - `123-456` becomes `123456`.
  - `"  123456 \n"` becomes `123456`.
  - `12.34/56` becomes `123456`.
- Case folding:
  - `ABCDEF0123` becomes `abcdef0123`.
  - `A1B2C 3D4E5` becomes `a1b2c3d4e5`.
- Backup-code shapes: dash-grouped `a1b2-c3d4-e5` becomes `a1b2c3d4e5`, and an already-clean `a1b2c3d4e5` is unchanged.
- Edge cases:
  - `' - '` becomes the empty string `''`.
  - `'12٣456'` (contains a non-ASCII digit) becomes `12456`. The character is dropped, not read as `3`.

## Relationships
The only graph neighbor is `src/modules/account/rules.yaml`. The file content does not show how the two connect. Presumably this file supplies the expected behavior for the normalization rule that `rules.yaml` relates to, but the content here does not confirm that.

## Notes
- This file holds data only. The code that loads and runs the cases is not visible here.
- Both example code styles are covered: purely numeric 6-digit codes and alphanumeric 10-character backup codes.
- Leading and trailing whitespace, including newlines, is treated like any other removable character.
