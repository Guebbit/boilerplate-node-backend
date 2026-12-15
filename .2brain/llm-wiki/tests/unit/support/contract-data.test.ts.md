---
source: tests/unit/support/contract-data.test.ts
source_sha256: 59157d948a3cb9730d2581c7e42dff69afbf7cfae1250088142e76f3df97ea5b
context_sha256: 877eb7018d5184818128a58e00962ee476d8e58269fa1ba0bb41c23e5cb375c2
generated_at: 2026-12-14T14:19:16.918594+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/support/contract-data.test.ts

## Purpose
Unit test for the `format: email` branch of the payload generator in `tests/support/contract-data.ts`. A single email shape (`word@example.com`) would not reflect real inboxes, and an over-tight email regex could reject plus-tags or long TLDs without anyone noticing. This test checks that every shape the generator can produce shows up across enough draws, and that every generated value passes the schema.

## Key elements
- `SAMPLE_COUNT` (200): number of draws, chosen so a 4-way random pick almost certainly hits every shape at least once.
- Test "generates a plus-tag, an 8+ character TLD, and a subdomain, across enough draws": builds `z.object({ email: z.email() })`, draws 200 emails via `validPayload<{ email: string }>(schema)`, and asserts at least one of each of these:
  - contains `+`
  - matches `/@[^.]+\.[a-z]{8,}$/` (TLD of 8+ letters)
  - matches `/@(?:[^.]+\.){2}[a-z]+$/` (subdomain)
- Test "never emits a value the schema itself rejects": over 200 draws, each generated email must pass `schema.safeParse`.

## Relationships
- Imports `validPayload` from `@tests/contract-data`, which corresponds to `tests/support/contract-data.ts`, the generator under test. The test passes it a zod schema and reads the `email` field of the result.

## Notes
- The tests are probabilistic: they rely on 200 random draws, so a shape that is very rarely generated could cause occasional failures.
- `describe`, `it` and `expect` are used without imports, so they are presumably test-runner globals.
