---
source: tests/unit/scenarios/development-transports.test.ts
source_sha256: a4dd732f25144f02a9df5e4f408da930e80bc21cfaf2c0d2ff67a523f076f890
context_sha256: 1db6f1e92515af6467e76d17917651897685b578d8c480dda6db78731674b2a0
generated_at: 2026-12-14T14:02:43.290421+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scenarios/development-transports.test.ts

## Purpose
A drift-guard test. It checks that the mail transports `registerDoubles` registers match the `DEVELOPMENT_TRANSPORTS` list that the production mail adapter keeps to explain a refusal. Production code may not import `scenarios/`, so the two lists are written separately and this test is the only place that notices if they diverge.

## Key elements
- **Single test: `names exactly the transports the development doubles register`**
  - Calls `jest.resetModules()`, because the suite's setup has already registered the doubles and the modules must be loaded again.
  - Uses `jest.doMock` on `@infrastructure/adapters/mail-transports`. The mock spreads the real module and replaces `registerMailTransport` with a `jest.fn` that records calls.
  - Dynamically imports `registerDoubles` from `@scenarios/support/doubles/register` and `DEVELOPMENT_TRANSPORTS` from `@infrastructure/adapters/mail-transports`.
  - Calls `registerDoubles()`, collects the first argument (the name) of each `registerMailTransport` call, and asserts that the sorted `DEVELOPMENT_TRANSPORTS` equals the sorted registered names.

## Relationships
No graph neighbors are listed. The file references these modules by import path:
- `@scenarios/support/doubles/register` supplies `registerDoubles`.
- `@infrastructure/adapters/mail-transports` supplies `DEVELOPMENT_TRANSPORTS` and `registerMailTransport`, which is partially mocked.

## Notes
- The mock is applied after `jest.resetModules()` and before the dynamic imports, so the freshly loaded `register` module picks up the mocked `registerMailTransport`. Reordering these steps would break the test.
- The comparison ignores order and is exact, so a transport missing from either side or an extra one fails the test.
- `toSorted()` requires a Node/TypeScript target that supports it.
