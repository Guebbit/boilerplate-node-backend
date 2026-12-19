---
source: src/infrastructure/persistence/mongo-errors.ts
generated_at: 2026-12-19T06:14:37.163645+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/persistence/mongo-errors.ts

## Purpose
Predicates for classifying Mongo/Mongoose write and connection failures as driver-level facts. Repositories and the HTTP error interpreter can use them without depending on the response layer. All of them accept `unknown`, because a caught rejection can be any value.

## Key elements
- `isDuplicateKey(error)`: true when the error's `code` is `11000` (E11000, a unique index refused the write). It checks the code rather than the message, because the message names the index and would break if the index were renamed.
- `isQueryTimeout(error)`: true when `code` is `50` (`MaxTimeMSExpired`, a query killed at its `maxTimeMS`). The HTTP layer answers it with 503 and its own `QUERY_TIMEOUT` code.
- `isConnectionError(error)`: true when no database server was reachable. It matches `name` against a set of driver and Mongoose names: `MongoServerSelectionError`, `MongooseServerSelectionError`, `MongoNetworkError`, `MongoNotConnectedError` and `MongoNetworkTimeoutError`. It also matches a bare `MongooseError` whose message contains `buffering timed out`.
- `MAX_TIME_MS_EXPIRED`, `CONNECTION_ERROR_NAMES` and `BUFFERING_TIMEOUT_MESSAGE`: private constants backing the checks above.

## Relationships
- `src/infrastructure/http/errors.ts` uses these checks in its interpreters. Duplicate key maps to 409 ("already taken"), and connection errors map to 503 through `databaseErrorInterpreter`. The code comments say query timeouts get 503 with `QUERY_TIMEOUT`.
- Repositories and persistence code use `isDuplicateKey`. The file's comments give one example: treating it as a retry signal on a racing upsert. They deliberately do not list callers.
- `tests/unit/infrastructure/persistence/mongo-errors.test.ts` is the unit test for this file.
- The other graph neighbors (`src/app/error-handling.ts`, `src/infrastructure/http/middlewares/idempotency.ts`, `src/infrastructure/persistence/lease.ts`, `src/modules/account/repository.ts`, `src/modules/account/services/export.ts`, `src/modules/account/services/oauth.ts`, `src/modules/webhooks/services/publish.ts`) are related through the dependency graph. The file itself does not describe how they use it.

## Notes
- Errors are matched by `code` or `.name`, never `instanceof`. `mongodb` is a transitive dependency of more than one package, so an `instanceof` check against the wrong copy would silently miss. A comment points to `isPermanentConnectError` in `runtime/database.ts` as using the same by-name technique.
- Mongoose's buffering timeout has no dedicated class. It is a bare `MongooseError`, so the check relies on the message text `buffering timed out`. That makes it the most fragile check in the file.
- Connection errors are meant to be "no server reachable" cases, never request-shape problems. A `MongooseError` with any other message returns false.
