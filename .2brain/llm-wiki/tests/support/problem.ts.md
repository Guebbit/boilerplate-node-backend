---
source: tests/support/problem.ts
source_sha256: 99cc09f2a20f8cb267f245f1f09cac2f6961478eb6ccae029b806aa73809350f
context_sha256: f0746c2a309b49e8a088b257e13d5cc96b4e4bde3a2f63b98b0283ab106a3a6b
generated_at: 2026-12-14T08:49:26.084652+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/problem.ts

## Purpose
Test helper for comparing problem-details response bodies. Each problem-details body carries an `instance` of the form `urn:uuid:<request id>`, so two responses to two different requests never share one. This file provides a helper that strips that per-request member so tests can assert that two requests received the same answer (for example, an enumeration guard, or a malformed id compared with an unknown one).

## Key elements
- `withoutInstance(body: object): object` — returns a copy of a parsed problem-details body with `instance` set to `undefined`, leaving all other members intact.

## Relationships
- `tests/integration/malformed-ids.test.ts` is the neighboring test file in the dependency graph. It is the kind of test this helper serves: one that compares responses for malformed and unknown ids.

## Notes
- The body is not mutated. `instance` is overwritten with `undefined` rather than deleted, so the key remains present with an `undefined` value. Equality assertions that treat `undefined` properties as absent (for example, Jest/Vitest `toEqual`) ignore it, while strict equality checks (such as `toStrictEqual`) do not.
- Only `instance` is removed. Any other per-request variation in a body would still make the comparison fail.
