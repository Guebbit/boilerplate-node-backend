---
source: src/infrastructure/persistence/mongo-errors.ts
generated_at: 2026-12-14T10:53:04.340758+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/persistence/mongo-errors.ts

## Purpose
Central, dependency-free predicates that classify Mongo/Mongoose write and connection failures as driver-level facts. It lets repositories and the HTTP error interpreter make these checks without reaching into the HTTP layer. Every check inspects an error's `code` or `name` rather than using `instanceof` or index-specific message text.

## Key elements
- `isDuplicateKey(error)`: true when `error.code === 11000` (E11000, a unique index refused a write). It checks the code, not the message, because the message names the index and breaks if the index is renamed.
- `isQueryTimeout(error)`: true when `error.code === 50` (`MaxTimeMSExpired`, a query killed at its `maxTimeMS`).
- `isConnectionError(error)`: true when the failure means no database server was reachable. It matches on `error.name`, against these names:
  - `MongoServerSelectionError`
  - `MongooseServerSelectionError`
  - `MongoNetworkError`
  - `MongoNotConnectedError`
  - `MongoNetworkTimeoutError`

  It also matches a bare `MongooseError` whose message includes `"buffering timed out"`.
- `MAX_TIME_MS_EXPIRED`, `CONNECTION_ERROR_NAMES` and `BUFFERING_TIMEOUT_MESSAGE` are module-private constants backing the checks above.

## Relationships
- `src/infrastructure/http/errors.ts`: its database error interpreter consumes these predicates. Duplicate key maps to "already taken" (409). Query timeout maps to 503 with its own `QUERY_TIMEOUT` code. Connection errors map to 503 instead of the generic 500.
- Repository-style callers such as `src/modules/account/repository.ts` use `isDuplicateKey` as a retry signal on racing upserts. The file's comment says the caller list is deliberately not maintained, so the other neighbors (`src/infrastructure/persistence/lease.ts`, `src/infrastructure/http/middlewares/idempotency.ts`, `src/modules/account/services/export.ts`, `src/modules/account/services/oauth.ts`, `src/modules/webhooks/services/publish.ts`, `src/app/error-handling.ts`) are likely consumers, but this file does not confirm which ones.
- `tests/unit/infrastructure/persistence/mongo-errors.test.ts`: unit tests for these predicates.

## Notes
- All predicates accept `unknown`, since a caught rejection can be any value. They return `false` for non-matching or non-object inputs, and `isConnectionError` tolerates `null` or `undefined`.
- Checking by `code` or `name` instead of `instanceof` is deliberate. `mongodb` is a transitive dependency of more than one package, so an `instanceof` against the wrong copy silently misses. The comment says `isConnectionError` follows the same by-`.name` approach as `isPermanentConnectError` in `runtime/database.ts`.
- The buffering-timeout case relies on message text, which is fragile. Mongoose throws a plain `MongooseError` with no dedicated class, so the message is the only distinguishing signal.
