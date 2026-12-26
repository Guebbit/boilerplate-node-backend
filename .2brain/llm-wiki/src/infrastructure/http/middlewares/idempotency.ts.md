---
source: src/infrastructure/http/middlewares/idempotency.ts
source_sha256: f7db635dfe38faf649a5725eb0e15b0cd75fa6dc9a90ac38085fd9e34d4ae5bb
context_sha256: 88092b3ff0af9635873dedc18b0cf1eec4fefec160f905a1c1a1ab05e8e172f0
generated_at: 2026-12-24T23:44:05.752767+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/http/middlewares/idempotency.ts

## Purpose
Express middleware implementing `Idempotency-Key` support so retried writes are safe. It is mounted per route (never globally). Most routes are opt-in at the header level: no key means no protection and no refusal. Do-not-retry operations, where a repeat would move money or stock twice, use `requireIdempotencyKey`, which refuses a missing key with 400. The ledger is stored in Mongo rather than Redis, because the cache runs with `allkeys-lru` and could evict a live record and cause a silent duplicate write.

## Key elements
- `IDEMPOTENCY_KEY_HEADER` / `KEY_PATTERN`: read the `idempotency-key` header. A key is 1–200 characters of `[\w-]`, either bare (Stripe-style) or as a quoted Structured Field String.
- `hasPrototypeKey`: recursively detects an own `__proto__` key in a body. `canonicalize` from `@guebbit/js-toolkit` 2.2.0 silently drops that key, so such bodies are refused instead of being mis-fingerprinted.
- `fingerprintOf`: builds a keyed `pseudonymise('idempotency', …)` value from the method, concrete path (`baseUrl` + `path`, not the route template) and the canonicalized body. It is keyed rather than a bare hash because bodies can contain plaintext passwords.
- `callerKeyOf`: `request.caller?.id`, or `ip:<ip>` for public routes. It scopes the `(key, caller)` unique index so one caller cannot read another's cached reply.
- `DoNotRetrySubject`, `OutcomeUnknownFacts`, `OutcomeUnknownSink`: describe a do-not-retry operation (`operation`, `subjectParam`) and the facts handed to the staff-notification sink.
- `registerOutcomeUnknownSink`: lets a higher-level module register the sink. Implementations must not throw or reject. The sink may be unregistered.
- `settleIdempotencyMarks(timeoutMs)`: waits for pending done-mark writes (tracked in `pendingMarks`) via `settleWithin`, so shutdown doesn't strand a key as `in_flight`.
- `REPLAYED_HEADERS` / `replayedHeadersOf`: capture `WWW-Authenticate`, `Allow`, `ETag` and `Content-Location` so a replay carries them. `Retry-After` is deliberately excluded.
- `IN_FLIGHT_LEASE_MS` (5 minutes) / `isAbandoned`: decide when an `in_flight` record's lease has expired.
- `Claim`, `StoredRecord`: internal types for the identity parts of a record and the fields read from a stored one.
- The excerpt ends while defining the do-not-retry "outcome unknown" answer (409, stored). The rest of the middleware is not shown.

## Relationships
- `src/infrastructure/http/middlewares/idempotency-model.ts`: provides `idempotencyRecordModel` and `IdempotencyRecordDocument`, the Mongo ledger with its TTL.
- `src/infrastructure/http/response.ts`: provides `markDoNotRetry` and `rejectResponse`.
- `src/infrastructure/http/preconditions.ts`: provides `keepEtag`.
- `src/infrastructure/persistence/mongo-errors.ts`: provides `isDuplicateKey`, used to detect a lost claim.
- `src/infrastructure/persistence/create-repository.ts`: provides `toStoredId`, used for the stored spelling of ids.
- `src/infrastructure/security/pseudonymise.ts`: provides the keyed fingerprinting.
- `src/infrastructure/adapters/logger.ts`, `src/infrastructure/i18n/index.ts` (`t`) and `src/domain-primitives/time.ts` (`MINUTE_MS`): logging, localized messages and the lease constant.
- `src/infrastructure/runtime/settle.ts`: provides `settleWithin`. `src/infrastructure/runtime/server-lifecycle.ts` is a neighbor, plausibly where `settleIdempotencyMarks` is called on shutdown, though the excerpt doesn't show this.
- `src/modules/account/routes.ts`: a neighbor, presumably a route-mounting consumer.
- The other neighbors (`scripts/docs/generate-role-matrix.ts`, `src/infrastructure/i18n/context.ts`, `src/infrastructure/observability/analytics/index.ts`) have no interaction visible in the excerpt.

## Notes
- A 429 never reaches the ledger. Every budget refuses before the key is claimed, and handlers must not answer 429 after a write.
- A do-not-retry key past the lease is never re-run. It gets a stored 409 "outcome unknown" and staff are told.
- An ordinary key past the lease runs the handler again.
- The in-flight lease says only that the lease expired, not that the attempt is dead.
- Further documentation is at `docs/understand/idempotency.md`.
