---
source: tests/unit/support/body-of.test.ts
source_sha256: a87d320c4c8fcc769a1a764130ae65c4824202752acc6f59b3f6930edddd931d
context_sha256: 9628a34785f14e131ba1e0e71f66493d91b082c83216725c0ad8efa69de74897
generated_at: 2026-12-14T09:33:38.151839+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/support/body-of.test.ts

## Purpose
Unit tests for the `bodyOf` test helper. They check that `bodyOf` returns a response body only when the status and body match a per-status response schema, and that it throws descriptive errors otherwise.

## Key elements
- `respond(status, body)`: builds a minimal `{ status, body }` response, which is all `bodyOf` reads.
- `SESSION`: a `{ status: 'ok' }` payload that fits `GetHealth200Response`.
- Test cases in `describe('bodyOf')`:
  - Returns the body when the status matches the schema's status (200) and the body is valid.
  - Throws when the status differs. The message must match `/expected 200, got 401.*success/`, so it names both statuses and includes the body.
  - Throws when the body fails the schema, here an extra `extra` key added to a valid body.
  - Throws `/per-status response schema/` when given a schema that isn't a per-status response (`zod.object({})`).

## Relationships
- Tests `bodyOf`, imported from `@tests/body-of`. This is the helper in `tests/support/body-of.ts`, assuming the alias resolves there.

## Notes
- The extra-key case only throws if `GetHealth200Response` rejects unknown keys. The test relies on this and doesn't say how the schema enforces it.
- The 200 status is not passed to `bodyOf`. It is implied by the schema, which is why a mismatch reports "expected 200".
