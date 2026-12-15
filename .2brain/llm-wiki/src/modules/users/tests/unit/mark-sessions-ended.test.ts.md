---
source: src/modules/users/tests/unit/mark-sessions-ended.test.ts
source_sha256: 1898c90579805c090719d91dd9d6ac7a2b51db5b4b59577fb897035a3acdabfe
context_sha256: 0d3938f1e4d581bce638b13a1740f3b0057111932aff0efedeb3ec3c006ce89c
generated_at: 2026-12-14T12:31:03.581190+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/tests/unit/mark-sessions-ended.test.ts

## Purpose
Unit tests for `markSessionsEnded` from the credentials service. They verify that the `tokensValidAfter` epoch on a user document is set or advanced to the given time, and is never moved backwards.

## Key elements
- `holder(tokensValidAfter?)`: test helper. It builds a stub `UserDocument` with only `tokensValidAfter` set, since that is the only field the function reads.
- `describe('markSessionsEnded')` with three cases:
  - **No epoch yet:** the epoch is set to the supplied date.
  - **Older epoch:** the epoch moves forward to the supplied date.
  - **Later epoch:** the epoch is left unchanged when the supplied date is earlier.

## Relationships
- `src/modules/users/services/credentials.ts`: provides `markSessionsEnded`, the function under test. It is called as `markSessionsEnded(user, at)` and mutates the passed document.
- `src/modules/users/model.ts`: provides the `UserDocument` type, imported as a type only. The stub is cast to it.
- `tests/support/stub.ts`: provides `asStub`, imported through the `@tests/stub` alias. It casts the partial object to `UserDocument`.

## Notes
- The tests use plain stubs rather than real Mongoose documents, so there is no database and no persistence. The assertions only check the in-memory property.
- The function is called synchronously and its return value is not checked. The tests only observe the mutation on the passed document.
