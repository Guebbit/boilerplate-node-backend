---
source: shared/rules/schemas/jobs.generated.schema.json
source_sha256: 9057e74778da5a6e6e853641c7ba2c489887cda1c53fca3da21eb4da68afdfe2
context_sha256: 1db6f1e92515af6467e76d17917651897685b578d8c480dda6db78731674b2a0
generated_at: 2026-12-14T07:34:14.953633+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/rules/schemas/jobs.generated.schema.json

## Purpose
A generated JSON Schema (draft 2020-12) describing a `jobs` configuration document: a map of job IDs to scheduled-job definitions. The `.generated` name suggests it is produced from another source (likely a code-level schema) rather than hand-edited. It lets tools and editors validate job definitions.

## Key elements
- **Root object**: requires a `jobs` property; no other top-level properties are allowed.
- **`jobs`**: an object whose keys are arbitrary strings and whose values are job definitions.
- **Job definition** (`additionalProperties: false`). Required fields:
  - `name`: string matching `^(reap|sweep):[a-z0-9]+(-[a-z0-9]+)*$`. It must start with `reap:` or `sweep:`, followed by a lowercase kebab-case slug.
  - `schedule`: string matching five whitespace-separated fields made of digits, `*`, `/`, `,` and `-`. This is a cron-style expression, checked by pattern only.
  - `summary`: non-empty string.
- **Optional field**:
  - `staleAfter`: either a positive integer (up to `9007199254740991`) or the literal string `"none"`. The schema gives no unit for the integer.

## Relationships
No graph neighbors. Nothing in the dependency graph is shown as consuming or producing this file.

## Notes
- Do not edit by hand; changes should be made in whatever generates it, which isn't identified here.
- The `schedule` pattern is permissive. It accepts any five fields of digits and `*/,-`, so values like `99 99 99 99 99` pass. It does not accept names such as `MON` or `@daily`.
- The `name` prefix (`reap`/`sweep`) is enforced, but the job-map key is not tied to `name`. Any consistency between them is not enforced by this schema.
- The `9007199254740991` maximum is typical of schemas generated from Zod/TypeScript number types.
