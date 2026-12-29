---
source: src/infrastructure/http/middlewares/idempotency.ts
source_sha256: dfbc509e03b157d9496a306e57c368711443c3d8c1701f86f6e4a1a9147c0bc1
context_sha256: 88092b3ff0af9635873dedc18b0cf1eec4fefec160f905a1c1a1ab05e8e172f0
generated_at: 2026-12-29T06:06:26.918058+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/http/middlewares/idempotency.ts

## Purpose
Express middleware implementing `Idempotency-Key` support so retried writes are safe. It is mounted per route (never globally). Most routes treat the header as optional. Do-not-retry routes (a repeat would move money or stock twice) use `requireIdempotencyKey`, which refuses a missing key with 400. The ledger is stored in Mongo rather than Redis, because the Redis cache runs with `allkeys-lru` and could evict a live record, which would silently allow a duplicate write.

## Key elements
- `IDEMPOTENCY_KEY_HEADER` / `KEY_PATTERN`: the header is read as `idempotency-key`. A key is 1–200 characters of `[\w-]`, either bare or double-quoted (Structured Field String form).
- `hasPrototypeKey`: recursively detects an own `__proto__` key in a body. `canonicalize` from `@guebbit/js-toolkit` drops that key, so such bodies are refused instead of being fingerprinted wrongly.
- `fingerprintOf(request)`: a keyed hash (`pseudonymise('idempotency', …)`) of method, concrete path (`baseUrl + path`) and canonicalized body. It is keyed, not a bare hash, because bodies can contain plaintext passwords. The same key with a different fingerprint is a client bug.
- `callerKeyOf(request)`: `request.caller?.id`, or `ip:<ip>` for public routes. This scopes the `(key, caller)` unique index so one caller cannot read another's cached reply. An API key has its own memory. A personal token shares its owner's memory.
- `StoredRecord`: the subset of `IdempotencyRecordDocument` fields the outcome logic uses.
- `DoNotRetrySubject` (`operation`, `subjectParam`) and `OutcomeUnknownFacts` (adds `tenantId`, `subjectId`, `since`, `recordId`): describe a do-not-retry route and the facts about a stuck key.
- `OutcomeUnknownSink` and `registerOutcomeUnknownSink`: a port that lets a higher-level module register how staff are notified. The sink must not throw or reject.
- `Claim` and `DoNotRetryFacts`: internal shape of one request's claim on a key.
- `pendingMarks` and `settleIdempotencyMarks(timeoutMs)`: track done-mark writes still in progress and wait for them (via `settleWithin`) during shutdown.
- `REPLAYED_HEADERS` and `replayedHeadersOf`: the headers stored and replayed with an answer: `WWW-Authenticate`, `Allow`, `ETag`, `Content-Location`, `Content-Language`. `Retry-After` is deliberately excluded.
- `IN_FLIGHT_LEASE_MS`: 5 minutes. Once an `in_flight` record is older than this, its attempt is presumed dead. An ordinary key runs the handler again. A do-not-retry key answers a stored 409 "outcome unknown", runs nothing, and notifies staff.
- The code that follows, including the lease check, `requireIdempotencyKey` and the middleware factory, is beyond what was visible and is not described here.

## Relationships
- `idempotency-model.ts`: provides `idempotencyRecordModel` and the `IdempotencyRecordDocument` type for the Mongo ledger, which has a TTL.
- `response.ts`: supplies `markDoNotRetry` and `rejectResponse`.
- `preconditions.ts`: supplies `keepEtag`.
- `mongo-errors.ts`: supplies `isDuplicateKey`, used when claiming a key against the unique index.
- `create-repository.ts`: supplies `toStoredId`.
- `pseudonymise.ts`: supplies the keyed hashing for fingerprints.
- `logger.ts`: provides the logger.
- `i18n/index.ts`: provides `t`, for translated messages. `i18n/context.ts` is a graph neighbor, but no direct use is visible here.
- `time.ts`: provides `MINUTE_MS`, used for the lease.
- `settle.ts`: provides `settleWithin`.
- `server-lifecycle.ts`: a graph neighbor. It presumably drains `settleIdempotencyMarks` at shutdown, but that is not shown in this excerpt.
- `src/modules/account/routes.ts`: a graph neighbor, presumably a consumer mounting the middleware.
- `ERROR_CODES` is imported from `@api/error-codes`.
- `analytics/index.ts` and `scripts/docs/generate-role-matrix.ts` are graph neighbors, but no interaction is visible in this excerpt.

## Notes
- The ledger never sees a 429: every budget refuses before the key is claimed, and a handler must not answer 429 after a write.
- The fingerprint uses the concrete path rather than the route template. Otherwise `/note/A/archive` and `/note/B/archive`, which have empty bodies, would replay A's answer for B.
- The sink is registered by a module from its `onRegistered` hook, because `infrastructure` cannot import that module. Without a registered sink (unit tests, or a project without tenants), the middleware still works.
- More detail is in `docs/understand/idempotency.md`.
