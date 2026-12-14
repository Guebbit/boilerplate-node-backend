---
source: tests/unit/infrastructure/persistence/mongo-errors.test.ts
source_sha256: b9824b7b608c8724486ad49889d6cd19ae783d00f4ec5292d2171e68ac53a71d
context_sha256: a375e9894ab423c080e60002e653afa6ba5ee369f7b3406532c324e2af5aae8c
generated_at: 2026-12-14T09:12:27.966658+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/persistence/mongo-errors.test.ts

## Purpose
Unit tests for the driver-level Mongo error predicates in `src/infrastructure/persistence/mongo-errors.ts`. They pin down that errors are classified by stable discriminators (numeric `code`, error `name`, or a specific Mongoose message) rather than by fragile message text or `instanceof`.

## Key elements
- `makeDuplicateKeyError()`: test helper that builds an `Error` with an E11000 message and `code: 11_000`.
- `describe('isDuplicateKey')`: true for code `11000`; false for an E11000 *message* without the code, for ordinary errors, for `undefined`, and for the near-miss code `11001`.
- `describe('isQueryTimeout')`: true for code `50` (MaxTimeMSExpired); false for a timeout-sounding message alone, for a duplicate-key code, for ordinary errors, and for `undefined`.
- `describe('isConnectionError')`:
  - True, matched by `name`, for `MongoServerSelectionError`, `MongooseServerSelectionError`, `MongoNetworkError`, `MongoNotConnectedError` and `MongoNetworkTimeoutError` (via `it.each`).
  - True for a bare `mongoose.Error` whose message is the "buffering timed out" text.
  - False for a bare `mongoose.Error` with an unrelated message ("Aggregate has empty pipeline"), for an ordinary error, and for `undefined`.

## Relationships
- Imports `isDuplicateKey`, `isConnectionError` and `isQueryTimeout` from `@infrastructure/persistence/mongo-errors`, which is `src/infrastructure/persistence/mongo-errors.ts`. That module is the only code under test.

## Notes
- Tests rely on Jest-style globals (`describe`, `it`, `expect`) with no explicit import.
- `mongoose` is imported only to construct a real `mongoose.Error` for the buffering-timeout cases.
- Message-based matching is deliberately avoided: the comments say E11000 text includes the index name and value, so matching it would break on index renames or on messages that merely quote it.
- The bare `MongooseError` is the base class for many Mongoose throws, so its message is the only signal. The tests check that the buffering-timeout message counts as an outage and that other messages do not.
