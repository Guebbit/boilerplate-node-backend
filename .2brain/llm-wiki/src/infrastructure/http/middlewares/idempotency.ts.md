---
source: src/infrastructure/http/middlewares/idempotency.ts
source_sha256: d75a68c61fc308e903c18fbecc2cde74c1411d87ab9e4ee7f499d5c46e76567f
context_sha256: 88092b3ff0af9635873dedc18b0cf1eec4fefec160f905a1c1a1ab05e8e172f0
generated_at: 2026-12-14T10:42:29.504309+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/http/middlewares/idempotency.ts

## Purpose

Express middleware implementing `Idempotency-Key` handling so retried writes are safe. It is mounted per route (never globally). Most routes treat the header as opt-in: no key means no protection and no refusal. Do-not-retry routes (repeating them moves money or stock twice) require a key and refuse a missing one with 400. The ledger is stored in Mongo rather than Redis, because the Redis cache runs `allkeys-lru` and could evict a live record and cause a silent duplicate write.

## Key elements

- `IDEMPOTENCY_KEY_HEADER` / `KEY_PATTERN`: the header name and the accepted key format. The key is 1–200 characters of `[\w-]`, either bare or quoted (a structured-field string).
- `hasPrototypeKey`: recursively detects an own `__proto__` key in a body. `canonicalize` from `@guebbit/js-toolkit` silently drops that key, so such bodies are refused rather than mis-fingerprinted.
- `fingerprintOf`: describes the request as method, concrete path (not the route template) and canonicalized body. It is hashed with `pseudonymise('idempotency', …)`, a keyed hash, so stored fingerprints don't expose plaintext such as signup passwords. Reusing a key with a different fingerprint is treated as a client bug.
- `callerKeyOf`: scopes keys per caller, using `request.caller.id` or `ip:<address>` for public routes. The unique index is on `(key, caller)`.
- `DoNotRetrySubject`, `OutcomeUnknownFacts`, `OutcomeUnknownSink`, `registerOutcomeUnknownSink`: a port through which a module can register a fire-and-forget callback. Staff are told when a do-not-retry key's first attempt never reported an outcome. The sink must not throw or reject.
- `Claim` / `DoNotRetryFacts`: internal shape of what a request knows when it claims a key.
- `settleIdempotencyMarks(timeoutMs)`: waits for pending done-mark writes (tracked in `pendingMarks`) so a shutdown doesn't strand keys as `in_flight`.
- `REPLAYED_HEADERS` / `replayedHeadersOf`: the headers stored and replayed with a response (`WWW-Authenticate`, `Allow`, `ETag`, `Content-Location`). `Retry-After` is deliberately excluded.
- `IN_FLIGHT_LEASE_MS` (5 minutes) / `isAbandoned`: after the lease expires, an ordinary key may run the handler again. A do-not-retry key answers a stored 409 "outcome unknown" and runs nothing.
- `requireIdempotencyKey`: the do-not-retry variant of the middleware, referenced in the header docs. Its definition and the main middleware body are beyond the visible portion of the file.

## Relationships

- `src/infrastructure/http/middlewares/idempotency-model.ts`: provides `idempotencyRecordModel` and the `IdempotencyRecordDocument` type, which backs the `StoredRecord` shape.
- `src/infrastructure/http/response.ts`: provides `markDoNotRetry` and `rejectResponse`.
- `src/infrastructure/http/preconditions.ts`: provides `keepEtag`.
- `src/infrastructure/persistence/mongo-errors.ts`: provides `isDuplicateKey`.
- `src/infrastructure/persistence/create-repository.ts`: provides `toStoredId`.
- `src/infrastructure/security/pseudonymise.ts`: provides the keyed hash used for fingerprints.
- `src/infrastructure/runtime/settle.ts`: provides `settleWithin`, used by `settleIdempotencyMarks`.
- `src/domain-primitives/time.ts`: provides `MINUTE_MS` for the lease.
- `src/infrastructure/adapters/logger.ts`: provides `logger`.
- `src/infrastructure/i18n/index.ts`: provides `t` for messages.
- `@api/error-codes`: provides `ERROR_CODES`.
- `src/infrastructure/runtime/server-lifecycle.ts`: a graph neighbor not visible in the shown imports. It is plausibly where `settleIdempotencyMarks` is called on shutdown, but that is not confirmed.
- `src/modules/account/routes.ts`: a graph neighbor not visible in the shown imports. It is likely a route mounting the middleware, but that is not confirmed.

## Notes

- A 429 never enters the ledger: every budget refuses before the key is claimed, and handlers must not answer 429 after a write.
- The fingerprint uses the concrete path, so `/note/A/archive` and `/note/B/archive` don't collide.
- `request.baseUrl` plus `request.path` is used, so the middleware must run after the request is matched to its route.
- Done-marks are written after the response is sent. That is why `settleIdempotencyMarks` exists.
- Background: `docs/understand/idempotency.md`.
