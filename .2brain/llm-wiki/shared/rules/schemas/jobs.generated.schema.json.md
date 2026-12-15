---
source: shared/rules/schemas/jobs.generated.schema.json
source_sha256: 9057e74778da5a6e6e853641c7ba2c489887cda1c53fca3da21eb4da68afdfe2
context_sha256: 1db6f1e92515af6467e76d17917651897685b578d8c480dda6db78731674b2a0
generated_at: 2026-12-14T10:24:15.051919+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/rules/schemas/jobs.generated.schema.json

## Purpose
A generated JSON Schema (draft 2020-12) describing a `jobs` registry: a map of job IDs to scheduled-job definitions. The `.generated` name suggests it is produced from another source (likely a code-side schema) rather than hand-edited, but the file itself does not say what generates it.

## Key elements
- **Root object**: requires a `jobs` property; no other top-level keys are allowed (`additionalProperties: false`).
- **`jobs`**: an object keyed by any string. Each value is a job definition.
- **Job definition** (no extra properties allowed):
  - `name` (required): string matching `^(reap|sweep):[a-z0-9]+(-[a-z0-9]+)*$`. It must start with the `reap:` or `sweep:` prefix, followed by a lowercase kebab-case slug.
  - `schedule` (required): string of exactly five whitespace-separated fields, each made only of digits, `*`, `/`, `,` or `-`. This is a cron-style expression. The pattern does not validate value ranges.
  - `summary` (required): non-empty string.
  - `staleAfter` (optional): either a positive integer (up to 2^53−1) or the literal string `"none"`. The schema does not state the unit.

## Relationships
No graph neighbors are listed, so no consumers or producers can be identified from this file alone.

## Notes
- Do not edit by hand if the file is regenerated. Change the upstream source instead.
- The map key and `name` are independent in the schema. Nothing enforces that they match.
- The `schedule` regex is loose. Values like `99 99 99 99 99` pass.
- `staleAfter` has no default in the schema. The meaning of omitting it versus `"none"` is not defined here.
