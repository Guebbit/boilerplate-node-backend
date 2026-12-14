---
source: tests/unit/infrastructure/http/errors.test.ts
source_sha256: 375ca02f3c174c9d8dd0160b1699bfe523724ebc208fa6f9c528d7c0e1f4a8d1
context_sha256: a2299944b918f01dba42d9b79a7f4a3e528035382f01875f010d742952f7f61f
generated_at: 2026-12-14T09:03:46.536562+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/http/errors.test.ts

## Purpose
Unit tests for the HTTP error types in `src/infrastructure/http/errors.ts`, centred on `databaseErrorInterpreter`. That function maps a driver or Mongoose error to an `[httpCode, message]` tuple, and `rejectDatabaseError` / `rejectDatabaseEnvelope` turn the tuple into a response. The tests pin the line between a client-fault 4xx and a server-fault 500. Several branches exist because a real request once got the wrong status, for example a malformed id on a public endpoint that returned 500 and echoed driver prose.

## Key elements
- **`mockedLogger`**: the `logger` from `@infrastructure/adapters/logger`, replaced with a mock of `log`/`info`/`warn`/`error`, so cases can assert on what was logged.
- **Fixture factories**:
  - `makeCastError`: an Error with an own `kind: 'ObjectId'`, `path` and `value`.
  - `makeDuplicateKeyError`: an Error with `code: 11000`.
  - `makeValidationError`: an Error with `name: 'ValidationError'` and no `kind`.
  - `makeBsonError`: an Error with `name: 'BSONError'` and no `kind`.
- **`describe('databaseErrorInterpreter')`**:
  - An ordinary Error gives `[500, message]`.
  - An empty message gives `'Unknown error'`. The source uses `||` rather than `??` so that `''` falls through.
  - The `kind` discriminator must be an own property, not an inherited one.
  - **CastError branch**:
    - It answers 422 with `'Invalid identifier'`.
    - The status is never NaN.
    - The message does not leak `kind`.
    - A number leading the prose message is ignored.
- **Duplicate-key branch**: answers `[409, 'Already exists']`. The message does not echo driver text such as the index name or `E11000`.
- **BSONError branch**: answers 422 `'Invalid identifier'` and does not leak the hex-string detail. It matches on `name`, not `instanceof`.
- **ValidationError branch**: answers 422 `'Invalid request'`, matches on `name`, and does not echo failing paths or the schema message. A plain Error still falls through to 500.
- **ConflictError branch**:
  - A subclass answers 409 with its own message.
  - An empty message gives `'Unknown error'`.
  - It matches on `instanceof`, so a same-shaped error that is not a subclass stays a 500.
- **PreconditionFailedError branch**: answers `[412, 'Precondition failed']`. `rejectDatabaseEnvelope('replaceProduct', ...)` yields status 412 with error code `PRECONDITION_FAILED`.

## Relationships
- **`src/infrastructure/http/errors.ts`**: the module under test. It supplies `ConflictError`, `databaseErrorInterpreter`, `isInfrastructureError`, `rejectDatabaseEnvelope` and `rejectDatabaseError`.
- **`src/infrastructure/adapters/logger.ts`**: its `logger` export is replaced with a mock so logging can be asserted.
- **`src/infrastructure/persistence/versioning.ts`**: supplies `PreconditionFailedError` for the 412 cases.
- **`src/infrastructure/runtime/busy.ts`**: supplies `ServiceBusyError`.
- **`src/infrastructure/observability/metrics-database.ts`**: supplies `queryTimeoutsTotal`.
- **`tests/support/stub.ts`**: supplies `asStub`, used to cast fixtures to `CastError`.
- **`tests/support/express.ts`**: supplies `makeResponseStub`.

The last three imports plus `ClientClosedError` (from `redis`) and the OpenTelemetry `SpanStatusCode`/`trace`/`Span` are imported here. The visible portion does not use them, so they are probably exercised in later tests.

## Notes
- **Name vs `instanceof`:** BSONError and ValidationError match on `name`, because `bson` arrives as a transitive dependency of two packages and an identity check against the wrong copy would silently go dead. ConflictError matches on `instanceof`, because its class has a single copy in infrastructure. The tests assert both contracts.
- **Message hygiene:** several tests assert that driver or validator text (user emails, schema paths, id encoding) never reaches the client message.
- **Module-owned subclasses:** `infrastructure` never imports `access` to build an `AccessInvariantError`. The tests subclass `ConflictError` locally instead.
