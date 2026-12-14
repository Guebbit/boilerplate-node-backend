---
source: tests/support/ids.ts
source_sha256: 28372ab68003db0551cf91165f07d8f2d467bd97f969f6571cb94ac87eeb72ec
context_sha256: 1c9fd4385a2e77cd47e72fc399dbd2a0a0f6dd1b70bb5b57e84aa3bc37b4dc44
generated_at: 2026-12-14T08:48:27.488401+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/ids.ts

## Purpose
Shared test helper that exports a single constant: a syntactically valid but never-seeded ObjectId used for "not found" cases. It lets tests exercise missing-document lookups without asserting on the absence of a real document, which a nearby test creating one could accidentally collide with.

## Key elements
- `MISSING_ID`: a 24-character string of `f` (`'f'.repeat(24)`). It is a valid ObjectId shape, intended for `findById`, `removeById`, and route-param lookups that should find nothing.

## Relationships
Imported by tests that need a "missing" identifier:
- `src/modules/notes/tests/contract/api.contract.test.ts`
- `src/modules/notes/tests/integration/capabilities.test.ts`
- `src/modules/notes/tests/integration/service.test.ts`
- `tests/contract/write-methods.test.ts`
- `tests/integration/bad-bodies.test.ts`

## Notes
- All `f`s is deliberate: it reads as obviously fake, unlike a realistic hex string that could pass for a real example id.
- No fixture should ever seed this id. Doing so would break the "not found" assumption.
