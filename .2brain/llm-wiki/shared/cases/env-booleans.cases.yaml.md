---
source: shared/cases/env-booleans.cases.yaml
source_sha256: 457aaeca2cafb993cf2c6361d2c8f14e4a3843f5ecfc746b6d547eaf7c94f46d
context_sha256: a0146af97a98de94a0c93e991ebe6136feb60fa50c7815591440a0fdd779c3db
generated_at: 2026-12-14T10:18:21.388470+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/cases/env-booleans.cases.yaml

## Purpose
A shared, data-driven test-case table that defines how a single word is read as a boolean when it comes from an environment variable, a query string, or a form field. It pins down the accepted vocabulary so that every implementation consuming the file parses booleans identically.

## Key elements
- `cases:` — a list of entries, each `{ name, word, expect }`.
  - `name`: human-readable description of the case.
  - `word`: the raw input string, including whitespace and odd values.
  - `expect`: `true`, `false`, or `invalid`.
- **On-words** (`true`): `1`, `true`, `yes`, `on`. Matching is case-insensitive (`TrUe`, `YES`) and surrounding whitespace is trimmed (`"  On \t"`).
- **Off-words** (`false`): `0`, `false`, `no`, `off`. Matching is also case-insensitive (`FALSE`) and trimmed (`' No '`).
- **Invalid** (`invalid`):
  - Empty and whitespace-only strings.
  - Abbreviations: `y`, `n`, `t`.
  - Numbers other than 0 and 1: `2`, `-1`.
  - Other words: `enabled`, `null`.
  - Typos: `truee`.
  - Object keys: `constructor`, `__proto__`.

## Relationships
The neighbor `shared/cases/authorization.cases.yaml` lives in the same `shared/cases/` directory. Nothing in this file's content references it. It is listed as a neighbor in the graph, but no direct interaction is visible here.

## Notes
- `invalid` means "not a boolean word". The header comment says a set-but-wrong environment value must be a boot error, never a silent default.
- Blank input is `invalid` at this layer. The header says it counts as unset one layer above, so that layer decides whether to apply a default.
- Typos are deliberately not guessed at (`truee` is invalid).
- The `constructor` and `__proto__` cases guard against implementations that look words up in a plain object, where inherited keys could match. A lookup table must not treat them as words.
