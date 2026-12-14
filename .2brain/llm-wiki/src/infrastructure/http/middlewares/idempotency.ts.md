---
source: src/infrastructure/http/middlewares/idempotency.ts
source_sha256: d75a68c61fc308e903c18fbecc2cde74c1411d87ab9e4ee7f499d5c46e76567f
context_sha256: 6af5c660e69f6d1daeb8de45542617ddb7d3b21f62e26dcfb36288330a89064e
generated_at: 2026-12-14T07:51:50.257714+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/http/middlewares/idempotency.ts

## Purpose
Express middleware that makes retried writes safe via the `Idempotency-Key` header. It is mounted per route (never globally), and stores its ledger in Mongo rather than Redis. Redis runs with `allkeys-lru`, which could evict a live record and cause a silent duplicate write. Most routes treat the header as optional. "Do-not-retry" routes (a repeat would move money or stock twice) require it and refuse a missing key with 400.

## Key elements
- `IDEMPOTENCY_KEY_HEADER` / `KEY_PATTERN`: read the header (lower-cased name). The key is 1–200 characters of `[\w-]`, either bare or double-quoted.
- `hasPrototypeKey`: recursively detects an own `__proto__` key in a body. `canonicalize` from `@guebbit/js-toolkit` silently drops such a key, so the body is refused rather than mis-fingerprinted.
- `fingerprintOf`: computes a keyed hash (`pseudonymise('idempotency', ...)`) of method, concrete `baseUrl + path` and the key-sorted canonical JSON body.
  - A keyed hash is used because bodies such as signup can contain plaintext passwords.
  - The concrete path is used, not the route template, so `/note/A/archive` and `/note/B/archive` differ.
- `callerKeyOf`: `request.caller?.id`, or `ip:<ip>` for public routes. The unique index is on `(key, caller)`, so callers cannot read each other's cached replies.
- `DoNotRetrySubject`, `OutcomeUnknownFacts`, `OutcomeUnknownSink`, `registerOutcomeUnknownSink`: a port through which another module registers a fire-and-forget callback. The callback tells staff that a do-not-retry key's outcome is unknown. Sinks must not throw or reject.
- `Claim` / `DoNotRetryFacts`: internal description of one request's claim on a key.
- `pendingMarks` / `settleIdempotencyMarks(timeoutMs)`: track in-progress "done" mark writes so shutdown can wait for them via `settleWithin`.
- `REPLAYED_HEADERS` / `replayedHeadersOf`: capture `WWW-Authenticate`, `Allow`, `ETag` and `Content-Location` from the response so a replay carries them. `Retry-After` is deliberately excluded.
- `IN_FLIGHT_LEASE_MS` (5 minutes) / `isAbandoned`: an `in_flight` record older than the lease is treated as abandoned. An ordinary key runs the handler again. A do-not-retry key answers a stored 409 "outcome unknown", runs nothing, and notifies staff.
- `requireIdempotencyKey`: referenced in the file header as the variant for do-not-retry routes. Its definition falls outside the visible portion.

## Relationships
- `src/infrastructure/http/middlewares/idempotency-model.ts`: provides `idempotencyRecordModel` and the `IdempotencyRecordDocument` type for the Mongo ledger.
- `src/infrastructure/http/response.ts`: provides `markDoNotRetry` and `rejectResponse`.
- `src/infrastructure/http/preconditions.ts`: provides `keepEtag`.
- `src/infrastructure/persistence/mongo-errors.ts`: provides `isDuplicateKey`, used for the unique-index claim.
- `src/infrastructure/persistence/create-repository.ts`: provides `toStoredId`.
- `src/infrastructure/security/pseudonymise.ts`: provides the keyed fingerprint hash.
- `src/infrastructure/adapters/logger.ts`: provides `logger`.
- `src/infrastructure/i18n/index.ts`: provides `t`, for translated refusal messages.
- `src/domain-primitives/time.ts`: provides `MINUTE_MS`, used for the lease.
- `src/infrastructure/runtime/settle.ts`: provides `settleWithin`, used by `settleIdempotencyMarks`.
- `src/infrastructure/runtime/server-lifecycle.ts`: a graph neighbor. The source shown does not say how it interacts, but `settleIdempotencyMarks` is the kind of export a shutdown hook would call.
- `src/modules/notes/routes.ts`: a graph neighbor, probably mounting the middleware on routes.
- `@api/error-codes`: provides `ERROR_CODES`.
- The `src/infrastructure/i18n/context.ts`, `src/infrastructure/observability/analytics/index.ts` and `scripts/docs/generate-role-matrix.ts` neighbors are not used in the visible portion.

## Notes
- The ledger never records a 429: all budgets refuse before the key is claimed, and handlers must not answer 429 after a write.
- The "done" mark is written after the response is sent, so the process must call `settleIdempotencyMarks` before it stops. Otherwise a key can be stranded `in_flight`, and on a do-not-retry route a retry becomes a false "outcome unknown".
- Reusing a key with a different fingerprint is treated as a client bug and caught, not papered over.
- Further background is in `docs/understand/idempotency.md`.
