---
source: tests/unit/scenarios/development-transports.test.ts
source_sha256: a4dd732f25144f02a9df5e4f408da930e80bc21cfaf2c0d2ff67a523f076f890
context_sha256: 1db6f1e92515af6467e76d17917651897685b578d8c480dda6db78731674b2a0
generated_at: 2026-12-14T09:17:41.081967+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scenarios/development-transports.test.ts

## Purpose
A drift guard for mail transport names. It checks that the transports `registerDoubles` registers (development doubles) match the `DEVELOPMENT_TRANSPORTS` list the production mail adapter keeps to explain a refusal. The two are written separately on purpose, because production code may not import `scenarios/`. This test is the only place that notices if one list changes without the other.

## Key elements
- **Single test: `names exactly the transports the development doubles register`**
  - Calls `jest.resetModules()`, because the suite's setup has already registered the doubles for real.
  - Uses `jest.doMock` on `@infrastructure/adapters/mail-transports`. The mock spreads the actual module and replaces `registerMailTransport` with a `jest.fn` that records its calls.
  - Dynamically imports `registerDoubles` from `@scenarios/support/doubles/register` and `DEVELOPMENT_TRANSPORTS` from `@infrastructure/adapters/mail-transports`.
  - Calls `registerDoubles()`, collects the first argument (name) of each `registerMailTransport` call, and asserts that the sorted `DEVELOPMENT_TRANSPORTS` equals the sorted registered names.

## Relationships
No graph neighbors. The test imports two modules by path alias:
- `@scenarios/support/doubles/register` supplies `registerDoubles`, the code under test.
- `@infrastructure/adapters/mail-transports` supplies `DEVELOPMENT_TRANSPORTS` and the real `registerMailTransport`, which is mocked here.

## Notes
- The mock is applied only after `jest.resetModules()` and before the dynamic imports. This ordering is needed for `registerDoubles` to pick up the mocked `registerMailTransport`.
- The comparison ignores order, since both sides are sorted with `toSorted()`.
- The mock sets `__esModule: true` and keeps all other real exports.
