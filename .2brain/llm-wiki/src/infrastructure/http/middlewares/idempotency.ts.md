---
source: src/infrastructure/http/middlewares/idempotency.ts
source_sha256: dfbc509e03b157d9496a306e57c368711443c3d8c1701f86f6e4a1a9147c0bc1
context_sha256: 6af5c660e69f6d1daeb8de45542617ddb7d3b21f62e26dcfb36288330a89064e
generated_at: 2026-12-29T05:18:22.040367+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/http/middlewares/idempotency.ts

## Purpose
Express middleware implementing `Idempotency-Key` handling so retried writes are safe. It is mounted per route (never globally). On most routes the header is optional, so callers who omit it get no protection. "Do-not-retry" routes (repeats would move money or stock twice) use `requireIdempotencyKey`, which refuses a missing key with 400. Records live in Mongo rather than Redis, because the Redis cache runs with `allkeys-lru` and could evict a live record, which would cause a silent duplicate write.

## Key elements
- `IDEMPOTENCY_KEY_HEADER` / `KEY_PATTERN`: the header name, and the accepted key format. This is 1–200 characters of `[\w-]`, either bare or wrapped in double quotes (a Structured Field String).
- `hasPrototypeKey`: recursively detects an own `__proto__` key in a body. `canonicalize` from `@guebbit/js-toolkit` drops such keys, which would make two different bodies fingerprint identically. The middleware refuses these bodies.
- `fingerprintOf`: a keyed hash (via `pseudonymise('idempotency', …)`) of the method, the concrete `baseUrl + path`, and the canonicalized JSON body. It is keyed so that stored password-bearing bodies can't be brute-forced from a dump. It uses the concrete path rather than the route template, so `/note/A/archive` and `/note/B/archive` don't collide.
- `callerKeyOf`: the scope for the `(key, caller)` unique index. It is `request.caller.id`, or `ip:<address>` for public routes.
- `StoredRecord`: the picked subset of `IdempotencyRecordDocument` fields needed to replay or compare a record (state, fingerprint, status, body, location, contentType, headers, timestamps).
- `DoNotRetrySubject`, `OutcomeUnknownFacts`, `OutcomeUnknownSink`: types describing a do-not-retry route's operation and subject param, and the facts handed to the sink when a key's first attempt never reported an outcome.
- `registerOutcomeUnknownSink`: installs the sink, a fire-and-forget port that must not throw or reject. A module registers itself from its `onRegistered`, since `infrastructure` can't import it. The middleware works with no sink registered.
- `Claim` / `DoNotRetryFacts`: the internal bundle of key, caller, fingerprint, optional do-not-retry facts, and optional `neverStored` answer fields.
- `pendingMarks` / `settleIdempotencyMarks(timeoutMs)`: tracks in-progress "done" mark writes and waits for them, up to a timeout, via `settleWithin`. This stops a shutdown from stranding a key as `in_flight`.
- `REPLAYED_HEADERS` / `replayedHeadersOf`: the headers stored and replayed with an answer (`WWW-Authenticate`, `Allow`, `ETag`, `Content-Location`, `Content-Language`). `Retry-After` is deliberately excluded.
- `IN_FLIGHT_LEASE_MS`: a 5-minute lease (`5 * MINUTE_MS`). After it, an `in_flight` record is presumed dead. An ordinary key may rerun the handler. A do-not-retry key answers a stored 409 "outcome unknown", runs nothing, and notifies staff.

## Relationships
- `idempotency-model.ts`: provides `idempotencyRecordModel` and the `IdempotencyRecordDocument` type, the Mongo ledger with a TTL.
- `response.ts`: supplies `markDoNotRetry` and `rejectResponse` for building refusals.
- `preconditions.ts`: supplies `keepEtag`.
- `mongo-errors.ts`: `isDuplicateKey` detects a lost claim on the unique index.
- `create-repository.ts`: `toStoredId` gives the stored spelling of the subject id.
- `security/pseudonymise.ts`: keyed fingerprint hashing.
- `adapters/logger.ts`: logging.
- `i18n/index.ts` (`t`): localized messages. `i18n/context.ts` is a neighbor, but this excerpt doesn't show how it is used.
- `domain-primitives/time.ts`: `MINUTE_MS` for the lease.
- `runtime/settle.ts`: `settleWithin`, behind `settleIdempotencyMarks`. `runtime/server-lifecycle.ts` is a neighbor, but the visible code doesn't show how the two interact.
- `modules/notes/routes.ts`: a route-mounting neighbor.
- `@api/error-codes`: `ERROR_CODES`.
- `scripts/docs/generate-role-matrix.ts` and `observability/analytics/index.ts` are graph neighbors, but the visible code shows no interaction with them.

## Notes
- No 429 is ever stored. Every budget refuses before the key is claimed, and handlers must not answer 429 after a write.
- Reusing a key with a different fingerprint is treated as a client bug and caught, not papered over.
- Quoted and bare key forms are both accepted, but a quoted value can't contain `\` escapes.
- A personal token shares the owner's idempotency memory with their session. An API key has its own.
- See `docs/understand/idempotency.md` for the full design.
