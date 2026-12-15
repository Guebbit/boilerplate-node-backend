---
source: src/infrastructure/http/errors.ts
source_sha256: 1fd69fb98a2d7b194d40166bb04b2c8706360e8db47bb3c7562dcfaaaf521bea
context_sha256: 5dcfeee933a4e9b0dee9fd062ea3693ec91bdcb299b4c991077611c93a48b3df
generated_at: 2026-12-14T10:40:39.255935+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/http/errors.ts

## Purpose
The database-error interpreter: the single place where a driver failure (Mongo, Mongoose, or an unreachable Redis) is mapped to an HTTP status, so every model answers a duplicate key, bad ObjectId, or outage the same way. It deliberately has no "throw with a status from anywhere" facility. Middleware that already holds the `Response` calls `rejectResponse` directly, and `http-errors` is the suggested answer if such a need ever arises.

## Key elements
- **`ConflictError`**: base class for domain errors that deserve 409 (the write is refused for what it would make true). Modules subclass it, and the interpreter recognises the family via `instanceof`. `infrastructure` itself names no module.
- **`isInfrastructureError(error)`**: true for a Mongo connection error, a Redis connection error, a query timeout, or a `ServiceBusyError`. These are the "server is temporarily broken" cases.
- **`databaseErrorInterpreter(error)`**: returns a `[status, message]` tuple. Branches are checked in this order:
  - own `kind` property (CastError): 422 "Invalid identifier"
  - duplicate key: 409 "Already exists"
  - `name === 'BSONError'`: 422 "Invalid identifier"
  - `name === 'ValidationError'`: 422 "Invalid request"
  - `ConflictError`: 409
  - `PreconditionFailedError`: 412 "Precondition failed"
  - query timeout: 503 "Query timed out"
  - other infrastructure error: 503 "Service unavailable"
  - fallback: 500 with the error's `.message`, or "Unknown error"
  
  A non-object rejection goes straight to a 500 "Unknown error".
- **`rejectServiceUnavailable(response, error?)`**: answers 503 through `rejectResponse`. The code is `QUERY_TIMEOUT` for a query timeout and `SERVICE_UNAVAILABLE` otherwise, with a localized message via `t(...)`. `rejectResponse` adds `Retry-After`.
- **`rejectDatabaseError(response, context, error)`**: the entry point for controller `.catch` handlers. It derives the status, logs, and sends the response. It reads `x-request-id` from the response for the log, and the driver message is logged but never returned to the client.
- **`rejectDatabaseEnvelope(context, error)`**: the same as `rejectDatabaseError` for services that have no `Response` and return an envelope instead. Its body is cut off in the source I was given, so only its signature and docs are known.
- **`logDatabaseFailure`** (module-private): logs `warn` for a 4xx and `error` for a 5xx. For a 5xx it also records the error on the active trace span. On a query timeout it increments `queryTimeoutsTotal`.

## Relationships
- **`./response`**: provides `rejectResponse` and `generateReject`, which build the actual reject responses and envelopes.
- **`@infrastructure/persistence/mongo-errors`**: supplies the `isDuplicateKey`, `isConnectionError`, and `isQueryTimeout` predicates.
- **`@infrastructure/persistence/versioning`**: supplies `PreconditionFailedError`, which maps to 412.
- **`@infrastructure/adapters/redis`**: supplies `isRedisConnectionError`.
- **`@infrastructure/runtime/busy`**: supplies `ServiceBusyError`, which maps to 503.
- **`@infrastructure/adapters/logger`**: used for the `warn`/`error` log lines. Its `serializeError` attaches the stack and scrubs the message.
- **`@infrastructure/observability/tracer`**: `recordErrorOnActiveSpan` marks the trace red on a 5xx.
- **`@infrastructure/observability/metrics-database`**: `queryTimeoutsTotal` counter.
- **`@infrastructure/i18n`**: `t` for the 503 messages.
- **`@api/error-codes`**: type-only `ErrorCode` import.
- **Callers** (not visible in this file's content): `src/app/error-handling.ts`, the controllers and services in the graph neighbors (for example `src/infrastructure/http/controller.ts`, `src/modules/access/services/grants.ts`, and `src/modules/account/controllers/get-refresh-token.ts`) are likely the consumers of these helpers.

## Notes
- The `ErrorCode` import is type-only on purpose. This file is on `contracts:bundle`'s incidental module-load path, which runs before `@api/error-codes` exists.
- `BSONError` and `ValidationError` are matched by `name`, not `instanceof`. `bson` is a transitive dependency of two packages, so `instanceof` against the wrong copy would silently return false. `ConflictError` uses `instanceof` because it is defined only once.
- The CastError check uses `Object.prototype.hasOwnProperty.call` so it works on null-prototype objects.
- A subclass of `ConflictError` must set its own `name`, because the base's `name` is not inherited automatically.
- For a 500, the log headline is the error's class name rather than its message, since the message can quote data.
- New status-mapping branches belong in `databaseErrorInterpreter`, not in controllers.
