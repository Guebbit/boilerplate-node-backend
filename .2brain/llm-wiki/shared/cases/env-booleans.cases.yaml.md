---
source: shared/cases/env-booleans.cases.yaml
source_sha256: 457aaeca2cafb993cf2c6361d2c8f14e4a3843f5ecfc746b6d547eaf7c94f46d
context_sha256: 1db6f1e92515af6467e76d17917651897685b578d8c480dda6db78731674b2a0
generated_at: 2026-12-24T23:24:18.662313+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/cases/env-booleans.cases.yaml

## Purpose
A shared, data-only table of test cases that defines how a single word is read as a boolean when it comes from an environment variable, a query string, or a form field. Parsing is trimmed and case-insensitive. Words that are not recognizably boolean map to `invalid`, so a set-but-wrong environment value is a boot error and never a silent default.

## Key elements
- `cases` — a list of entries, each with `name`, `word` (the raw input) and `expect` (`true`, `false` or `invalid`).
- **On-words** (`true`): `1`, `true`, `yes`, `on`. This includes mixed case (`TrUe`, `YES`) and surrounding whitespace (`"  On \t"`).
- **Off-words** (`false`): `0`, `false`, `no`, `off`. This includes `FALSE` and `" No "`.
- **Invalid words** (`invalid`):
  - empty and whitespace-only strings
  - the single letters `y`, `n` and `t`
  - `2` and `-1`
  - `enabled`
  - the typo `truee`
  - `null`
  - the object-key words `constructor` and `__proto__`

## Relationships
No graph neighbors. The file is plain YAML fixture data. Its comment says blank counts as "unset" one layer above the parser, so blank handling belongs to a calling layer and not to the parser under test. The file does not name the implementation or the test runner that consumes it.

## Notes
- Only the exact words listed above are accepted. Abbreviations (`y`, `n`, `t`), other numbers and near-misses are deliberately `invalid` and are not guessed at.
- The `constructor` and `__proto__` cases guard against a lookup that falls through to inherited object properties and treats them as valid words.
- Inside the parser, `invalid` is a distinct outcome and is not the same as `false`. Callers decide what to do with it; per the file comment, a set-and-wrong environment value is a boot error.
