---
source: src/infrastructure/persistence/mongo-errors.ts
source_sha256: fc649ae0ad37e7faaf685d8b978820a4a5f947b19f22a987fc7775d5e313e920
context_sha256: 3bf8f285e24807bdb3b6e00123f187a300f39a2884196bd40bda11c4f85d08ea
generated_at: 2026-12-14T08:01:25.770446+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/persistence/mongo-errors.ts

## Purpose
Small set of predicates that classify a caught Mongo/Mongoose rejection by driver-level facts (error code or name). It exists so repositories and the HTTP error interpreter can make these checks without reaching into the HTTP layer for something that is really a driver fact.

## Key elements
- `isDuplicateKey(error)`: true when `error.code === 11000` (E11000, a unique index refused the write). Checks the code rather than the message, since the message names the index and would break on a rename.
- `isQueryTimeout(error)`: true when `error.code === 50` (`MaxTimeMSExpired`, a query killed at its `maxTimeMS`).
- `isConnectionError(error)`: true when the failure means the database was unreachable. It matches by `.name` against `MongoServerSelectionError`, `MongooseServerSelectionError`, `MongoNetworkError`, `MongoNotConnectedError` and `MongoNetworkTimeoutError`. It also matches a bare `MongooseError` whose message includes `"buffering timed out"`.
- `MAX_TIME_MS_EXPIRED`, `CONNECTION_ERROR_NAMES`, `BUFFERING_TIMEOUT_MESSAGE`: module-private constants backing the predicates above.

## Relationships
- `src/infrastructure/http/errors.ts`: its interpreter consumes these checks. Duplicate key maps to "already taken" (409), query timeout to 503 with its own `QUERY_TIMEOUT` code, and connection errors to 503 via `databaseErrorInterpreter`, rather than the generic 500.
- `src/infrastructure/persistence/lease.ts`: a persistence-layer neighbor. Repositories use `isDuplicateKey` as a retry signal on a racing upsert.
- `src/infrastructure/http/middlewares/idempotency.ts` and `src/app/error-handling.ts`: related through the dependency graph. The source doesn't state how they use these predicates.
- `tests/unit/infrastructure/persistence/mongo-errors.test.ts`: unit tests for these predicates.

## Notes
- All predicates accept `unknown` and are safe on any caught value, including `null` and non-objects.
- Detection is by error code or `.name`, never `instanceof`. `mongodb` is a transitive dependency of more than one package, so an `instanceof` against the wrong copy would silently miss.
- The buffering-timeout case relies on message text because Mongoose gives it no dedicated class, only the bare `MongooseError` also used for programmer errors.
- Connection-error naming follows the same approach as `isPermanentConnectError` in `src/infrastructure/runtime/database.ts`.
