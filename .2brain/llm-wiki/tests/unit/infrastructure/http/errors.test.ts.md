---
source: tests/unit/infrastructure/http/errors.test.ts
source_sha256: 7d82a12a1e7ba6a187801bab1cfe499a19559d6fca22be2f67b49b641c69afcc
context_sha256: a2299944b918f01dba42d9b79a7f4a3e528035382f01875f010d742952f7f61f
generated_at: 2026-12-24T23:41:10.852833+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/http/errors.test.ts

## Purpose
Unit tests for the HTTP error types in `src/infrastructure/http/errors.ts`. They pin how `databaseErrorInterpreter` turns driver and Mongoose errors into `[httpCode, message]` tuples, and how `rejectDatabaseError` and `rejectDatabaseEnvelope` turn those tuples into responses. The point is to decide whether a failure is the client's fault (4xx) or the server's (500). Several branches exist because real requests produced the wrong status, for example a malformed id on a public endpoint that returned 500 and echoed driver text.

## Key elements
- **Logger mock**: the `logger` module is replaced with `log`, `info`, `warn` and `error` mocks. `mockedLogger` lets tests assert what was logged and at what level.
- **Fixture factories**:
  - `makeCastError`: an Error with an own `kind: 'ObjectId'`.
  - `makeDuplicateKeyError`: an Error with `code: 11000`.
  - `makeValidationError`: an Error with `name: 'ValidationError'`.
  - `makeBsonError`: an Error with `name: 'BSONError'`.
- **`describe('databaseErrorInterpreter')`**:
  - An ordinary Error gives `[500, message]`.
  - An empty message gives `[500, 'Unknown error']`. The source uses `||` rather than `??` for this.
  - `kind` must be an own property, not an inherited one.
  - Nested **CastError branch**: answers 422 `'Invalid identifier'`. It must not leak `kind`, and it must ignore a number at the start of the message.
- **Duplicate-key branch**: answers `[409, 'Already exists']`. The message must not contain driver text such as `E11000` or the index name.
- **BSONError branch**: answers `[422, 'Invalid identifier']`. It must not leak the id encoding details.
- **ValidationError branch**: answers `[422, 'Invalid request']`. It must not echo the failing paths or the schema message.
- **ConflictError branch**: answers 409 with the subclass message, or `'Unknown error'` if that message is empty.
- **SessionEndedError branch**: answers 401 with the error's message (a subclass behaves the same). It also tests the response door:
  - `rejectDatabaseError` sends a plain 401 and logs the message with `logger.warn` (`'changePassword - proof is stale'`, `status: 401`).
  - It does not call `logger.error`, and the message is not in the JSON body.
  - The "other door", `rejectDatabaseEnvelope`, is also tested for a 401 envelope. The visible content cuts off there.

## Relationships
- **`src/infrastructure/http/errors.ts`**: the module under test. It supplies `ConflictError`, `SessionEndedError`, `databaseErrorInterpreter`, `isInfrastructureError`, `rejectDatabaseEnvelope` and `rejectDatabaseError`.
- **`src/infrastructure/adapters/logger.ts`**: its `logger` export is mocked, so tests can assert log calls and levels.
- **`tests/support/stub.ts`**: `asStub` casts the CastError fixtures to `CastError`.
- **`tests/support/express.ts`**: `makeResponseStub` builds a fake Express response for the `rejectDatabaseError` tests.
- **`src/infrastructure/persistence/versioning.ts`** (`PreconditionFailedError`), **`src/infrastructure/runtime/busy.ts`** (`ServiceBusyError`) and **`src/infrastructure/observability/metrics-database.ts`** (`queryTimeoutsTotal`): imported alongside `ClientClosedError` from `redis` and the OpenTelemetry `SpanStatusCode` and `trace`. The visible part of the file doesn't use them. They are presumably for error branches, span status and timeout metrics tested further down.

## Notes
- **Name vs `instanceof`**: BSONError and ValidationError match on `name`, never `instanceof`. `bson` can arrive as a transitive dependency of two packages, so an identity check could silently go dead. ConflictError is the opposite. It has one copy, so it matches with `instanceof`, and an error with the same shape that doesn't extend it falls through to 500.
- **Own `kind`**: CastError detection requires `kind` as an own property.
- **No status parsing**: the CastError status must never be parsed from the prose message. A NaN status makes `res.status` throw in Express.
- **No leaked details**: the 409 and 422 branches deliberately return generic messages. Driver and schema text can contain user data such as emails, or internal detail such as the id format.
