---
source: tests/unit/infrastructure/persistence/mongo-errors.test.ts
source_sha256: b9824b7b608c8724486ad49889d6cd19ae783d00f4ec5292d2171e68ac53a71d
context_sha256: a375e9894ab423c080e60002e653afa6ba5ee369f7b3406532c324e2af5aae8c
generated_at: 2026-12-14T13:56:20.039205+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/persistence/mongo-errors.test.ts

## Purpose
Unit tests for the Mongo error-classification predicates in `src/infrastructure/persistence/mongo-errors.ts`. They pin down that driver errors are recognised by numeric `code` or error `name` (and, for one Mongoose case, a message). They do not rely on `instanceof` or on message text in the other cases.

## Key elements
- `makeDuplicateKeyError()`: test helper. It builds an `Error` with an E11000-style message and `code: 11_000`.
- `describe('isDuplicateKey')`:
  - Returns true for code 11000.
  - Returns false for a plain error whose message merely says "E11000 duplicate key error". The code is the discriminator because the message names the index and value and would break on an index rename.
  - Returns false for ordinary errors and `undefined`.
  - Returns false for a near-miss code (11001).
- `describe('isQueryTimeout')`:
  - Returns true for code 50 (MaxTimeMSExpired).
  - Returns false for a message-only "operation exceeded time limit" error.
  - Returns false for a duplicate-key code, an ordinary error, and `undefined`.
- `describe('isConnectionError')`:
  - Returns true, via `it.each`, for errors whose `name` is one of `MongoServerSelectionError`, `MongooseServerSelectionError`, `MongoNetworkError`, `MongoNotConnectedError` or `MongoNetworkTimeoutError`.
  - Returns true for a bare `mongoose.Error` with a "buffering timed out" message.
  - Returns false for a bare `mongoose.Error` with an unrelated message ("Aggregate has empty pipeline"). That class is the base for other Mongoose throws, so the message is the only signal.
  - Returns false for an ordinary error and `undefined`.

## Relationships
- Imports `isDuplicateKey`, `isConnectionError` and `isQueryTimeout` from `@infrastructure/persistence/mongo-errors` (`src/infrastructure/persistence/mongo-errors.ts`). That module is the only code under test.

## Notes
- Connection errors are matched by `name`. The tests build them with `Object.assign(new Error(...), { name })` rather than real driver classes.
- All three predicates are tested to accept `undefined` and return false.
- The file imports `mongoose` directly, only to construct real `mongoose.Error` instances for the buffering-timeout cases.
- `describe`, `it` and `expect` are used without imports, so the file relies on global test functions from the test runner.
