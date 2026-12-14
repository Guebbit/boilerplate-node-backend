---
source: src/infrastructure/http/errors.ts
source_sha256: 1fd69fb98a2d7b194d40166bb04b2c8706360e8db47bb3c7562dcfaaaf521bea
context_sha256: 7299fc320b4dab4636fcd4a54420d5298b9443c1683055cd67840b05c511ff15
generated_at: 2026-12-14T07:49:53.847659+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/http/errors.ts

## Purpose
The single place where a database or infrastructure failure (Mongo, Mongoose, or an unreachable Redis) is mapped to an HTTP status, so every model answers a duplicate key, a bad ObjectId or an outage the same way. It also provides the helpers controllers and services use to log and send that answer. It deliberately has no "throw with a status from anywhere" facility. A middleware that already holds the `Response` calls `rejectResponse` directly instead.

## Key elements
- **`ConflictError`**: base class for domain errors that deserve 409. A module throws its own subclass, and the interpreter recognises the family with `instanceof`. `infrastructure` never names a module.
- **`isInfrastructureError(error)`**: true for a Mongo connection error, a Redis connection error, a query timeout, or a `ServiceBusyError`. These all mean 503 (the server is temporarily broken, not the request).
- **`databaseErrorInterpreter(error)`**: returns a `[httpCode, message]` tuple. Branches are checked in this order:
  - own `kind` property (CastError): 422 "Invalid identifier"
  - duplicate key: 409 "Already exists"
  - `name === 'BSONError'`: 422 "Invalid identifier"
  - `name === 'ValidationError'`: 422 "Invalid request"
  - `ConflictError`: 409 with the error's message
  - `PreconditionFailedError`: 412 "Precondition failed"
  - query timeout: 503 "Query timed out"
  - other infrastructure errors: 503 "Service unavailable"
  - any other object: 500 with its string `message`, or "Unknown error"
  - non-objects: 500 "Unknown error"
- **`rejectServiceUnavailable(response, error?)`**: sends a 503 through `rejectResponse` with one error item. The item is `QUERY_TIMEOUT` for a query timeout and `SERVICE_UNAVAILABLE` otherwise, with `t()`-translated messages. `rejectResponse` adds `Retry-After`.
- **`rejectDatabaseError(response, context, error)`**: the entry point for every controller `.catch`. It derives the status, logs it (using the `x-request-id` response header when present), then sends the 503 via `rejectServiceUnavailable` or any other status via `rejectResponse(response, status)`.
- **`rejectDatabaseEnvelope(context, error)`**: the same as `rejectDatabaseError` for code with no `Response`, such as services. It returns the reject envelope for the derived status. Its body is cut off in the source I was given, so I can't describe it further.
- `logDatabaseFailure` (module-private): logs at `warn` for 4xx and `error` for 5xx. For a 5xx it also records the error on the active trace span. For a query timeout it increments `queryTimeoutsTotal`.

## Relationships
- **`src/infrastructure/persistence/mongo-errors.ts`**: supplies `isDuplicateKey`, `isConnectionError` and `isQueryTimeout`.
- **`src/infrastructure/persistence/versioning.ts`**: supplies `PreconditionFailedError`, which maps to 412.
- **`src/infrastructure/adapters/redis.ts`**: supplies `isRedisConnectionError`.
- **`src/infrastructure/runtime/busy.ts`**: supplies `ServiceBusyError`, which maps to 503.
- **`src/infrastructure/http/response.ts`**: supplies `rejectResponse` and `generateReject`, which build and send the error envelopes.
- **`src/infrastructure/adapters/logger.ts`**: the logger gets `error` under its own key, so its serializer can attach a stack trace and scrub the message.
- **`src/infrastructure/observability/tracer.ts`**: `recordErrorOnActiveSpan` marks the span as failed for 5xx.
- **`src/infrastructure/observability/metrics-database.ts`**: `queryTimeoutsTotal` counts query timeouts.
- **`src/infrastructure/i18n/index.ts`** (`t()`) supplies the 503 messages. This file is not in the graph-neighbor list.
- **`@api/error-codes`**: the `ErrorCode` type, imported type-only.
- **`src/app/error-handling.ts`**: per the docs here, the global error handler and controllers share the 503 answer via `rejectServiceUnavailable`.

## Notes
- BSONError and ValidationError are detected by `name`, not `instanceof`. `bson` is a transitive dependency of two packages, so `instanceof` against the wrong copy would silently return false.
- `ConflictError` is checked with `instanceof` because the class is defined only here, so there is no second copy.
- `ConflictError` does not set its own `name` in subclasses. A subclass must set it itself.
- The `kind` check uses `Object.prototype.hasOwnProperty.call`, so it works on null-prototype objects.
- The 500 message is read from `message` without requiring `instanceof Error`. The log headline for a 500 uses the error class name instead, because the message can quote data.
- The driver's message is logged and never returned to the client.
- `ErrorCode` is imported type-only because this file is on the incidental module-load path of `contracts:bundle`, which runs before `@api/error-codes` exists.
- New status mappings belong in `databaseErrorInterpreter`, not in a controller.
