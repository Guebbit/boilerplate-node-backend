---
source: src/infrastructure/http/middlewares/idempotency.ts
source_sha256: f7db635dfe38faf649a5725eb0e15b0cd75fa6dc9a90ac38085fd9e34d4ae5bb
context_sha256: 6af5c660e69f6d1daeb8de45542617ddb7d3b21f62e26dcfb36288330a89064e
generated_at: 2026-12-24T04:22:08.842686+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/http/middlewares/idempotency.ts

## Purpose
Express middleware implementing `Idempotency-Key` handling so retried writes are safe. It is mounted per route (never globally). It is opt-in at the header level, so a caller who sends no key gets no protection and no refusal. Do-not-retry operations, where a repeat would move money or stock twice, use `requireIdempotencyKey` instead, which refuses a missing key with 400. The ledger is stored in Mongo rather than Redis, because the Redis cache runs `allkeys-lru` and could evict a live record and cause a silent duplicate write.

## Key elements
- `IDEMPOTENCY_KEY_HEADER` / `KEY_PATTERN`: read the `idempotency-key` header. A key is 1–200 chars of `[\w-]`, either bare or wrapped in double quotes (Structured Field String form).
- `hasPrototypeKey(value)`: recursively detects an own `__proto__` key in a body. `canonicalize` from `@guebbit/js-toolkit` 2.2.0 silently drops that key, so such bodies are refused rather than mis-fingerprinted.
- `fingerprintOf(request)`: a keyed hash (`pseudonymise('idempotency', ...)`) of method, concrete path (`baseUrl + path`, not the route template) and the canonicalized body. It is keyed, not a bare hash, because bodies can contain plaintext passwords. A reused key with a different fingerprint is treated as a client bug.
- `callerKeyOf(request)`: `request.caller?.id`, or `ip:<ip>` for public routes. Keys are scoped per caller, so another caller can't read a cached reply by guessing a key. API keys have their own memory. Personal tokens share their owner's.
- `StoredRecord`: the picked fields of `IdempotencyRecordDocument` that the outcome logic needs (state, fingerprint, status, body, location, contentType, headers, timestamps).
- `DoNotRetrySubject`, `OutcomeUnknownFacts`, `OutcomeUnknownSink`, `registerOutcomeUnknownSink(sink)`: a port through which another module registers a fire-and-forget notifier. It tells staff when a do-not-retry key's first attempt never reported an outcome. Implementations must not throw or reject.
- `Claim` / `DoNotRetryFacts`: internal shape of a request's key claim (key, caller, fingerprint, optional do-not-retry facts).
- `pendingMarks` and `settleIdempotencyMarks(timeoutMs)`: track in-progress "done" mark writes, which happen after the response is sent. Shutdown can wait on them via `settleWithin`, so a stopped process doesn't leave a key stuck `in_flight`.
- `REPLAYED_HEADERS` / `replayedHeadersOf(response)`: the headers stored and replayed with an answer: `WWW-Authenticate`, `Allow`, `ETag`, `Content-Location`. `Retry-After` is deliberately excluded.
- `IN_FLIGHT_LEASE_MS` (5 minutes) and `isAbandoned(existing)`: an `in_flight` record older than the lease is treated as abandoned. An ordinary key may then run again. A do-not-retry key answers a stored 409 "outcome unknown" and runs nothing.
- The imports and the module doc also refer to `requireIdempotencyKey`, the 400 and 409 responses, and duplicate-key handling. Their implementations are in the part of the file beyond this excerpt.

## Relationships
- `src/infrastructure/http/middlewares/idempotency-model.ts`: provides `idempotencyRecordModel` and the `IdempotencyRecordDocument` type for the Mongo ledger, which has a unique `(key, caller)` index and a TTL.
- `src/infrastructure/http/response.ts`: `markDoNotRetry` and `rejectResponse` are imported to build refusals.
- `src/infrastructure/http/preconditions.ts`: `keepEtag` is imported.
- `src/infrastructure/persistence/mongo-errors.ts`: `isDuplicateKey` is used to detect a lost claim race.
- `src/infrastructure/persistence/create-repository.ts`: `toStoredId` converts ids to their stored spelling.
- `src/infrastructure/security/pseudonymise.ts`: supplies the keyed fingerprint hash.
- `src/infrastructure/runtime/settle.ts`: `settleWithin` backs `settleIdempotencyMarks`. `src/infrastructure/runtime/server-lifecycle.ts` is the likely shutdown consumer, though that isn't visible in this excerpt.
- `src/domain-primitives/time.ts`: `MINUTE_MS` is used for the lease.
- `src/infrastructure/adapters/logger.ts` and `src/infrastructure/i18n/index.ts` (`t`): logging and localised messages. `src/infrastructure/i18n/context.ts` is a neighbor but isn't imported in the visible portion.
- `@api/error-codes`: `ERROR_CODES` is used for refusals.
- `src/modules/notes/routes.ts`: a route module that mounts the middleware, for example for note archive.
- `src/infrastructure/observability/analytics/index.ts` and `scripts/docs/generate-role-matrix.ts` are graph neighbors, but no interaction is visible in the shown portion.

## Notes
- The concrete path is fingerprinted so that `/note/A/archive` and `/note/B/archive` (both with an empty body) don't replay each other's answers.
- The ledger never records a 429. Every budget refuses before the key is claimed, and handlers must not answer 429 after a write.
- With no registered `OutcomeUnknownSink` (unit tests, or a project without a tenant), the middleware still works.
- More background is in `docs/understand/idempotency.md`.
