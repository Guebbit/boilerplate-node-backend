---
source: src/infrastructure/http/errors.ts
source_sha256: 618f5c67219646580ff7f967c44ea0b314d681a3be1b8785e5ff7c172a10ad88
context_sha256: 5dcfeee933a4e9b0dee9fd062ea3693ec91bdcb299b4c991077611c93a48b3df
generated_at: 2026-12-24T23:43:26.531283+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/http/errors.ts

## Purpose
The single place where a database or infrastructure failure (Mongo, Mongoose, unreachable Redis) is mapped to an HTTP status and response, so every model answers duplicate keys, bad ObjectIds and outages the same way. It deliberately has no "throw with a status from anywhere" facility. Middleware that already holds the `Response` calls `rejectResponse` directly instead.

## Key elements
- `ConflictError`: base class for domain errors that deserve 409. Modules subclass it, and the interpreter recognises the whole family with `instanceof`.
- `SessionEndedError`: raised when a session ends while a request is running. It maps to 401, and the message goes to the log only. Modules may subclass it.
- `isInfrastructureError(error)`: true for a Mongo connection error, a Redis connection error, a query timeout, or a `ServiceBusyError`. These are server-side 503 conditions.
- `databaseErrorInterpreter(error)`: returns a `[httpCode, message]` tuple. Branches are checked in this order:
  - Own `kind` property (CastError): 422 "Invalid identifier".
  - Duplicate key: 409 "Already exists".
  - `BSONError` by name: 422 "Invalid identifier".
  - `ValidationError` by name: 422 "Invalid request".
  - `ConflictError`: 409.
  - `SessionEndedError`: 401.
  - `PreconditionFailedError`: 412 "Precondition failed".
  - Query timeout: 503 "Query timed out".
  - Other infrastructure errors: 503 "Service unavailable".
  - Anything else with a string `message`: 500 with that message, or "Unknown error" if it is empty.
  - Non-objects: 500 "Unknown error".
- `rejectServiceUnavailable(response, error?)`: answers 503 through `rejectResponse`. The error item is `QUERY_TIMEOUT` for a killed query and `SERVICE_UNAVAILABLE` otherwise, with translated messages via `t(...)`. `rejectResponse` adds `Retry-After`.
- `rejectDatabaseError(response, context, error)`: the entry point for controller `.catch` handlers. It derives the status with `databaseErrorInterpreter`, reads the `x-request-id` response header, and logs the failure. The rest of this function is not shown in the provided source, so its exact response handling is not documented here.
- `logDatabaseFailure` (internal): logs `warn` for a 4xx and `error` for a 5xx. For a 5xx it also calls `recordErrorOnActiveSpan`. On a query timeout it increments `queryTimeoutsTotal`. A 500's headline uses the error's class name instead of its message, because the message may quote data. The raw `error` is passed under its own key so the logger can serialize it.

## Relationships
- `./response`: uses `rejectResponse` and `generateReject` to build error responses.
- `@infrastructure/persistence/mongo-errors`: supplies `isDuplicateKey`, `isConnectionError` and `isQueryTimeout`.
- `@infrastructure/persistence/versioning`: supplies `PreconditionFailedError`, which maps to 412.
- `@infrastructure/adapters/redis`: supplies `isRedisConnectionError`.
- `@infrastructure/runtime/busy`: supplies `ServiceBusyError`, which counts as an infrastructure error.
- `@infrastructure/adapters/logger`: used for severity-split logging.
- `@infrastructure/observability/tracer` and `metrics-database`: used to mark the span as errored and to count query timeouts.
- `@infrastructure/i18n`: supplies `t` for the 503 messages.
- `@api/error-codes`: imported as a type only, for `ErrorCode`.
- The neighbor list suggests that `src/app/error-handling.ts` (the global handler) and the controllers, such as `src/modules/account/controllers/get-refresh-token.ts`, call these helpers. The header comment confirms that both the global error handler and a controller's own `.catch` use `rejectServiceUnavailable`. Subclasses of `ConflictError` come from modules such as `src/modules/access/services/grants.ts`, but the shown source does not confirm which module defines which subclass.

## Notes
- `BSONError` and `ValidationError` are matched by `name`, not `instanceof`. `bson` is a transitive dependency of two packages, so `instanceof` against the wrong copy would silently fail. `ConflictError` uses `instanceof` because the class is defined only here.
- The `kind` check uses `Object.prototype.hasOwnProperty.call`, so it works on null-prototype objects.
- The driver's message is logged and never returned to the client.
- `ErrorCode` is imported type-only because this file sits on the `contracts:bundle` module-load path, which runs before `@api/error-codes` exists.
- New status branches belong in `databaseErrorInterpreter`, not in controllers.
- If a throw-with-status facility is ever needed, the file's header points to `http-errors` rather than a custom class.
