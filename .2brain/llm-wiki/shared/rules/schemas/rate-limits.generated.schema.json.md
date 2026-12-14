---
source: shared/rules/schemas/rate-limits.generated.schema.json
source_sha256: 8b3c5da87fe4e54c2d54eade6e32bbfb609ccd58bebadca6841ab52fbb1aba1f
context_sha256: 1db6f1e92515af6467e76d17917651897685b578d8c480dda6db78731674b2a0
generated_at: 2026-12-14T07:34:28.053769+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/rules/schemas/rate-limits.generated.schema.json

## Purpose
A generated JSON Schema (draft 2020-12) that describes the shape of a rate-limit registry: a single `rateLimits` object mapping arbitrary string keys to rate-limit definitions. It lets tooling validate that each entry declares its identity, environment-variable override, default ceiling, window, bounds description, and audit setting.

## Key elements
- **`rateLimits`** (required, only top-level property): an object whose keys are any string and whose values are rate-limit entries. No other top-level properties are allowed.
- **Entry fields**, all required, with no extra properties allowed:
  - `name`: non-empty string.
  - `namespace`: kebab-case string matching `^[a-z][a-z0-9]*(-[a-z0-9]+)*$`.
  - `environmentVariable`: string matching `^NODE_[A-Z0-9_]+$`.
  - `defaultMax`: positive integer, at most 9007199254740991.
  - `windowMs`: either the literal string `"shared"` or a positive integer up to 9007199254740991.
  - `bounds`: non-empty string.
  - `audited`: either a boolean or the literal string `"first"`.

## Relationships
No dependency-graph neighbors. Nothing in the file references other files.

## Notes
- The `.generated.` in the filename marks this as a generated artifact. Edit the source it is generated from, not this file. The source is not identified here.
- `windowMs: "shared"` is a sentinel string. The file does not say what it is shared with.
- The file does not define what `bounds` contains beyond being a non-empty string, or what `"first"` means for `audited`.
- Environment variable names must start with the `NODE_` prefix.
