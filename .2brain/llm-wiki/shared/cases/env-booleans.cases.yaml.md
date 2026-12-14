---
source: shared/cases/env-booleans.cases.yaml
source_sha256: 457aaeca2cafb993cf2c6361d2c8f14e4a3843f5ecfc746b6d547eaf7c94f46d
context_sha256: 47395d5d9ecdca54ac6c8384a4ba17d84977a7d12dd4ff0aa6da549239311e00
generated_at: 2026-12-14T07:28:44.130353+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/cases/env-booleans.cases.yaml

## Purpose
A shared, data-driven table of test cases that defines how a single word is interpreted as a boolean when it comes from an environment variable, a query string or a form field. Matching is trimmed and case-insensitive. Anything that is not a recognised boolean word is `invalid`, so a set-but-wrong env value is a boot error rather than a silent default. Blank input also counts as unset one layer above this parser.

## Key elements
Top-level `cases:` list. Each entry is `{ name, word, expect }`, where `expect` is `true`, `false` or `invalid`.

- **On-words (`true`):** `1`, `true`, `yes`, `on`. Case-insensitive (`TrUe`, `YES`) and whitespace-trimmed (`"  On \t"`).
- **Off-words (`false`):** `0`, `false`, `no`, `off`. Case-insensitive (`FALSE`) and whitespace-trimmed (`" No "`).
- **Invalid (`invalid`):**
  - empty or whitespace-only strings
  - the short forms `y`, `n`, `t`
  - the numbers `2` and `-1`
  - `enabled`
  - the typo `truee`, which is not guessed at
  - `null`
  - the inherited object keys `constructor` and `__proto__`, which must not be treated as words

## Relationships
- Sits beside `shared/cases/money.cases.yaml`, which follows the same shared-cases layout. Nothing in the visible content references it directly.
- The file contains only data. Whatever parser consumes it must map each `word` to `true`, `false` or `invalid`.

## Notes
- `invalid` is a distinct outcome, not `false`. Unrecognised words must not fall back to a default.
- The `constructor` and `__proto__` cases guard against implementations that look words up in a plain object, where inherited keys would otherwise match.
- Blank handling is split across layers. This table treats blank as `invalid`, while the layer above treats blank as unset.
- Only the exact word sets listed above are accepted. Notably `y`/`n`/`t` and `enabled` are rejected.
