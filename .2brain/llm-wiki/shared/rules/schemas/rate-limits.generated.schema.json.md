---
source: shared/rules/schemas/rate-limits.generated.schema.json
source_sha256: 8b3c5da87fe4e54c2d54eade6e32bbfb609ccd58bebadca6841ab52fbb1aba1f
context_sha256: 1db6f1e92515af6467e76d17917651897685b578d8c480dda6db78731674b2a0
generated_at: 2026-12-14T10:24:28.690831+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/rules/schemas/rate-limits.generated.schema.json

## Purpose
A generated JSON Schema (draft 2020-12) describing the shape of a rate-limit configuration: a single top-level `rateLimits` map whose entries each define one named rate limiter. The `.generated` filename suggests it is produced by tooling and should not be edited by hand.

## Key elements
- **`rateLimits`** (required, only allowed top-level property): an object keyed by arbitrary strings. Each value is a rate-limit entry. No other top-level properties are permitted.
- **Entry fields**, all required, with no extra properties allowed:
  - `name`: non-empty string.
  - `namespace`: kebab-case string matching `^[a-z][a-z0-9]*(-[a-z0-9]+)*$`.
  - `environmentVariable`: string matching `^NODE_[A-Z0-9_]+$`.
  - `defaultMax`: positive integer, at most 9007199254740991.
  - `windowMs`: either the literal string `"shared"` or a positive integer up to 9007199254740991.
  - `bounds`: non-empty string.
  - `audited`: either a boolean or the literal string `"first"`.

## Relationships
No graph neighbors are listed, so no interactions with other files can be confirmed from this file alone.

## Notes
- The schema validates structure only. It does not say what `bounds`, `"shared"` for `windowMs`, or `"first"` for `audited` mean semantically.
- `environmentVariable` must start with `NODE_`.
- Both `additionalProperties: false` at the entry level and at the root make the schema strict: unknown keys fail validation.
