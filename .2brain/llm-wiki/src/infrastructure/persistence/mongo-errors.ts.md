---
source: src/infrastructure/persistence/mongo-errors.ts
source_sha256: fc649ae0ad37e7faaf685d8b978820a4a5f947b19f22a987fc7775d5e313e920
context_sha256: 8c6c53232e247004c60e8329cdee1b1b3fd205d67c8801620653a5b5ebc85df8
generated_at: 2026-12-24T23:45:50.494371+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/persistence/mongo-errors.ts

## Purpose
Predicates that classify Mongo/Mongoose failures by driver-level facts (error code or name). They let repositories and the HTTP error interpreter make these checks without reaching into the HTTP layer for something that isn't an HTTP concern.

## Key elements
- `isDuplicateKey(error)`: true when the error has `code === 11000` (E11000, a unique index refused the write). It checks the code, not the message, because the message names the index and would break if the index were renamed.
- `isQueryTimeout(error)`: true when `code === 50` (`MaxTimeMSExpired`, a query killed at its `maxTimeMS`). The code is checked, not `instanceof`. The HTTP layer answers this with 503 and its own `QUERY_TIMEOUT` code.
- `isConnectionError(error)`: true when no database server was reachable. It matches `error.name` against a fixed set: `MongoServerSelectionError`, `MongooseServerSelectionError`, `MongoNetworkError`, `MongoNotConnectedError` and `MongoNetworkTimeoutError`. It also matches a bare `MongooseError` whose message contains `"buffering timed out"`.
- Private constants: `MAX_TIME_MS_EXPIRED`, `CONNECTION_ERROR_NAMES` and `BUFFERING_TIMEOUT_MESSAGE`.

All three predicates take `unknown` and return `false` for non-object or non-matching input.

## Relationships
- `src/infrastructure/http/errors.ts`: its interpreters use these predicates. `databaseErrorInterpreter` maps connection errors to 503, and duplicate-key errors read as "already taken" (409).
- Repositories and persistence code: `src/modules/account/repository.ts` and `src/infrastructure/persistence/lease.ts` are graph neighbors. The source describes the repository use as treating duplicate-key as a retry signal on a racing upsert.
- `tests/unit/infrastructure/persistence/mongo-errors.test.ts`: unit tests for these predicates.
- The remaining neighbors (`src/app/error-handling.ts`, `src/infrastructure/http/middlewares/idempotency.ts`, `src/modules/account/services/export.ts`, `src/modules/account/services/oauth.ts`, `src/modules/webhooks/services/publish.ts`) are related through the dependency graph. The file doesn't say how they use it.

## Notes
- Detection avoids `instanceof` on purpose. `mongodb` is a transitive dependency of more than one package, so an `instanceof` against the wrong copy would silently miss.
- The buffering-timeout case relies on message text. Mongoose gives it no dedicated class, and the bare `MongooseError` is also used for programmer errors. Matching the name alone would be too broad, so the message is the only distinguishing signal.
- The connection-error check follows the same name-based approach as `isPermanentConnectError` in `runtime/database.ts`.
- The source deliberately does not list callers, since such a list goes stale.
