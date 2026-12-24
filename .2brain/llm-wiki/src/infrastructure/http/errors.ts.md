---
source: src/infrastructure/http/errors.ts
source_sha256: 618f5c67219646580ff7f967c44ea0b314d681a3be1b8785e5ff7c172a10ad88
context_sha256: 7299fc320b4dab4636fcd4a54420d5298b9443c1683055cd67840b05c511ff15
generated_at: 2026-12-24T04:21:46.200379+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/http/errors.ts

## Purpose
The single place where database and infrastructure failures (Mongo, Mongoose, unreachable Redis) are mapped to an HTTP status. Every model and controller therefore answers a duplicate key, a bad ObjectId, or an outage the same way. It deliberately has no "throw with a status from anywhere" facility. A middleware that already holds the `Response` calls `rejectResponse` directly instead.

## Key elements
- **`ConflictError`**: base class for domain errors that deserve 409. Modules throw their own subclasses. The interpreter recognises the whole family with `instanceof`. `infrastructure` names no module.
- **`SessionEndedError`**: thrown when a session ends mid-request. It maps to 401. Its message goes to the log only and is never sent to the client.
- **`isInfrastructureError(error)`**: true for a Mongo connection error, a Redis connection error, a query timeout, or a `ServiceBusyError`. These are the 503 cases.
- **`databaseErrorInterpreter(error)`**: returns a `[httpCode, message]` tuple. The branches are checked in this order:
  - own `kind` property (CastError): 422 "Invalid identifier"
  - duplicate key: 409 "Already exists"
  - `name === 'BSONError'`: 422 "Invalid identifier"
  - `name === 'ValidationError'`: 422 "Invalid request"
  - `ConflictError`: 409
  - `SessionEndedError`: 401
  - `PreconditionFailedError`: 412 "Precondition failed"
  - query timeout: 503 "Query timed out"
  - other infrastructure errors: 503 "Service unavailable"
  - any other object: 500 with its `.message`, or "Unknown error" if the message is empty or missing
  - a non-object: 500 "Unknown error"
- **`rejectServiceUnavailable(response, error?)`**: answers 503 through `rejectResponse`. It uses error code `QUERY_TIMEOUT` for a query timeout and `SERVICE_UNAVAILABLE` otherwise. Both messages are localised with `t(...)`. `rejectResponse` adds `Retry-After`.
- **`rejectDatabaseError(response, context, error)`**: the entry point for controller `.catch` handlers. It derives the status from the interpreter and reads the `x-request-id` header. It then logs through a private `logDatabaseFailure`. The visible part of the file ends partway through this function, so how it builds the final response is not shown here.
- **`logDatabaseFailure`** (private):
  - A 4xx is logged at `warn` and a 5xx at `error`.
  - A 5xx also calls `recordErrorOnActiveSpan`.
  - A query timeout increments `queryTimeoutsTotal`.
  - The log headline for a 500 is the error's class name, not its message, because the message can quote data.
  - The raw `error` is passed under its own key so the logger's serializer can attach a stack and scrub the message.

## Relationships
- **`./response`**: provides `rejectResponse` and `generateReject`, which turn a status and error items into the HTTP body.
- **`persistence/mongo-errors`**: supplies `isDuplicateKey`, `isConnectionError`, and `isQueryTimeout`.
- **`persistence/versioning`**: supplies `PreconditionFailedError`, mapped to 412.
- **`adapters/redis`**: supplies `isRedisConnectionError`.
- **`runtime/busy`**: supplies `ServiceBusyError`, mapped to 503.
- **`adapters/logger`**: used for `warn` and `error` logging.
- **`observability/tracer`** and **`observability/metrics-database`**: provide the span error recording and the `queryTimeoutsTotal` counter.
- **`i18n`**: `t()` localises the 503 messages.
- **`src/app/error-handling.ts`**: the doc comments say the global error handler and controllers share `rejectServiceUnavailable`. That is the likely consumer, though its code is not shown here.
- **`src/infrastructure/http/controller.ts`**: likely calls `rejectDatabaseError` from its `.catch` handlers. This is inferred from the doc comments, not from visible code.
- **Tests**: `tests/unit/app/error-handling.test.ts` and `tests/integration/persistence/query-time-limit.test.ts` are graph neighbours.

## Notes
- The `ErrorCode` import is type-only. This file sits on the `contracts:bundle` module-load path, which runs before `@api/error-codes` exists.
- `BSONError` and `ValidationError` are detected by `name`, not `instanceof`. `bson` is a transitive dependency of two packages, so `instanceof` against the wrong copy would silently return false. `ConflictError` uses `instanceof` because it is defined only once.
- The `kind` check uses `Object.prototype.hasOwnProperty.call`, so it works on null-prototype objects.
- The order of the branches matters. The query-timeout and infrastructure checks come before the generic 500 fallback.
- The driver's message is logged and never returned to the client.
- A new status branch belongs in `databaseErrorInterpreter`, not in a controller.
- If a general status-carrying error is ever needed, the file's header says to use `http-errors`, not a custom class.
