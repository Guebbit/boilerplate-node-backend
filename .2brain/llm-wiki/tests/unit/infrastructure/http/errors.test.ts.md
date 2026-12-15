---
source: tests/unit/infrastructure/http/errors.test.ts
source_sha256: 375ca02f3c174c9d8dd0160b1699bfe523724ebc208fa6f9c528d7c0e1f4a8d1
context_sha256: a2299944b918f01dba42d9b79a7f4a3e528035382f01875f010d742952f7f61f
generated_at: 2026-12-14T13:46:10.608761+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/http/errors.test.ts

## Purpose
Unit tests for the HTTP error handling in `src/infrastructure/http/errors.ts`. They check how `databaseErrorInterpreter` and the rejection helpers map driver and Mongoose errors to `[httpCode, message]` tuples and response envelopes. The main aim is to keep client faults (4xx) separate from server faults (500). Several cases are regression guards for real requests that returned the wrong status or leaked driver text.

## Key elements
- **Logger mock**: the logger module is replaced with `log`/`info`/`warn`/`error` mocks. `mockedLogger` is the typed handle for asserting on logging.
- **Fixture factories**:
  - `makeCastError`: an Error with an own `kind: 'ObjectId'`.
  - `makeDuplicateKeyError`: an Error with `code: 11000`.
  - `makeValidationError`: an Error with `name: 'ValidationError'`.
  - `makeBsonError`: an Error with `name: 'BSONError'`.
- **`databaseErrorInterpreter` suites**:
  - Generic: an ordinary Error gives `[500, message]`, and an empty message gives `'Unknown error'`. An inherited `kind` is not treated as a CastError.
  - CastError: gives 422 with `'Invalid identifier'`. The status is never NaN, the message does not leak `kind`, and a leading number in the message text is ignored.
  - Duplicate key: gives `[409, 'Already exists']`, and the E11000 text and index name are not echoed.
  - BSONError: gives 422 `'Invalid identifier'` and does not leak the id encoding details.
  - ValidationError: gives 422 `'Invalid request'` and does not echo the failing paths.
  - ConflictError: a subclass gives 409 with its own message, and an empty message gives `'Unknown error'`.
  - PreconditionFailedError: gives `[412, 'Precondition failed']`.
- **Envelope check**: `rejectDatabaseEnvelope('replaceProduct', new PreconditionFailedError())` matches status 412 with the code `PRECONDITION_FAILED`.
- **Imported but not used in the visible portion**: `rejectDatabaseError`, `isInfrastructureError`, `ServiceBusyError`, `ClientClosedError`, `makeResponseStub`, `SpanStatusCode`, `trace`, `Span` and `queryTimeoutsTotal`. They are presumably used in later tests.

## Relationships
- **`src/infrastructure/http/errors.ts`**: the module under test. It supplies `ConflictError`, `databaseErrorInterpreter`, `isInfrastructureError`, `rejectDatabaseEnvelope` and `rejectDatabaseError`.
- **`src/infrastructure/adapters/logger.ts`**: mocked so tests can assert on log calls.
- **`src/infrastructure/persistence/versioning.ts`**: provides `PreconditionFailedError`, which is expected to map to 412.
- **`src/infrastructure/runtime/busy.ts`**: provides `ServiceBusyError`, imported for later tests.
- **`src/infrastructure/observability/metrics-database.ts`**: provides `queryTimeoutsTotal`, imported alongside the OpenTelemetry span APIs.
- **`tests/support/stub.ts`**: provides `asStub`, used to type CastError fixtures.
- **`tests/support/express.ts`**: provides `makeResponseStub`, a fake Express response imported for the `rejectDatabaseError` tests.

## Notes
- **Discrimination rules differ by error type.**
  - BSONError and ValidationError match on `name`, not `instanceof`. `bson` can arrive as a transitive dependency of two packages, so an identity check could silently fail.
  - CastError matches on an own `kind` property.
  - Duplicate key matches on the numeric `code`.
  - ConflictError matches on `instanceof`, because there is only one copy of the class. An error that merely has a similar name or shape must stay a 500.
- **Empty messages use `||`, not `??`.** An empty message must fall through to the placeholder.
- **Messages sent to clients are generic on purpose.** The tests assert that driver prose, schema paths, index names and user data are not echoed.
- **The BSONError case matters for a public endpoint.** `POST /products/search` is public and takes an `id` filter, so a malformed id used to return 500 without a token.
- **The catch-all 500 must stay reachable.** A test checks that an unrecognised error is not reported as the caller's fault.
