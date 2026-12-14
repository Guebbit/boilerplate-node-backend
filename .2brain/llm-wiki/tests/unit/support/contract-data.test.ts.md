---
source: tests/unit/support/contract-data.test.ts
source_sha256: 59157d948a3cb9730d2581c7e42dff69afbf7cfae1250088142e76f3df97ea5b
context_sha256: 877eb7018d5184818128a58e00962ee476d8e58269fa1ba0bb41c23e5cb375c2
generated_at: 2026-12-14T09:34:09.101533+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/support/contract-data.test.ts

## Purpose
Unit test for the `format: email` branch of the payload generator in `tests/support/contract-data.ts`. A single email shape (`word@example.com`) would not resemble real inboxes, and an over-tight email regex could reject plus-tags or long TLDs without anyone noticing. This test checks that the generator's varied email shapes actually show up across many draws, and that every generated value is accepted by the schema.

## Key elements
- `SAMPLE_COUNT` (200): number of draws, chosen so a 4-way random pick almost certainly hits every shape at least once.
- Test "generates a plus-tag, an 8+ character TLD, and a subdomain, across enough draws": builds `z.object({ email: z.email() })`, draws 200 emails via `validPayload`, and asserts that at least one:
  - contains `+`
  - matches `/@[^.]+\.[a-z]{8,}$/` (TLD of 8+ letters)
  - matches `/@(?:[^.]+\.){2}[a-z]+$/` (subdomain)
- Test "never emits a value the schema itself rejects": for 200 draws, runs `schema.safeParse` on each generated email and expects success.

## Relationships
- Imports `validPayload` from `@tests/contract-data`, which maps to `tests/support/contract-data.ts`. That file is the generator under test. It is called as `validPayload<{ email: string }>(schema)` with a zod schema.

## Notes
- The shape check is statistical. Each shape is drawn at random, so a missing shape across 200 draws is very unlikely but not impossible.
- Relies on global `describe`/`it`/`expect`, with no explicit test-framework import.
- The shape assertions only check that each shape appears at least once. They do not pin the exact set of shapes the generator can produce.
