---
source: tests/unit/support/body-of.test.ts
source_sha256: a87d320c4c8fcc769a1a764130ae65c4824202752acc6f59b3f6930edddd931d
context_sha256: 9628a34785f14e131ba1e0e71f66493d91b082c83216725c0ad8efa69de74897
generated_at: 2026-12-14T14:18:50.812608+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/support/body-of.test.ts

## Purpose
Unit tests for the `bodyOf` test helper. They check that `bodyOf` returns a response body only when the status matches the one the given per-status schema stands for and the body parses against that schema.

## Key elements
- `respond(status, body)`: builds a minimal `{ status, body }` response, which is all `bodyOf` reads.
- `SESSION`: a `{ status: 'ok' }` body that fits `GetHealth200Response`.
- Test cases in `describe('bodyOf')`:
  - Status 200 with a valid body returns the body.
  - A mismatched status (401) throws an error matching `/expected 200, got 401.*success/`. The message names both statuses and includes the body.
  - A body with an extra field (`extra: 1`) throws, so the schema is applied strictly.
  - A non-per-status schema (`zod.object({})`) throws an error matching `/per-status response schema/`.

## Relationships
- Tests `bodyOf`, imported through the `@tests/body-of` alias. This presumably resolves to `tests/support/body-of.ts`, the listed neighbor, which holds the helper under test.

## Notes
- The helper infers the expected status from the schema itself, since the tests never pass a status explicitly. The 200 comes from the `GetHealth200Response` schema.
- The extra-field test passes only if `GetHealth200Response` rejects unknown keys.
