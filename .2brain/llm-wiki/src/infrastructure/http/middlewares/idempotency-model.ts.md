---
source: src/infrastructure/http/middlewares/idempotency-model.ts
source_sha256: 30bceb732417a41f2f81c4a9687eaaceb35bcb9dd7445599d51263a798e00162
context_sha256: cd4ec09ca08e8c1e676d91fb32ed5e2e668e298af32c874bd0886f5ebadd8214
generated_at: 2026-12-14T07:51:29.994106+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/http/middlewares/idempotency-model.ts

## Purpose
Defines the Mongoose schema and model for the idempotency ledger: one document per `(key, caller)` that stores a retried write's fingerprint and, once the handler has answered, its outcome. It is infrastructure-owned rather than belonging to a domain module, the same exception `rate-limit.ts`'s store has, because the collection belongs to no domain. The read/write flow built on it lives in `idempotency.ts`.

## Key elements
- `IdempotencyRecordState` — type `'in_flight' | 'done'`, derived from the private `IDEMPOTENCY_RECORD_STATES` tuple, which is also the schema's `enum`.
- `IdempotencyRecordDocument` — document interface with `key`, `caller`, `fingerprint`, `state`, and the optional response fields `status`, `body`, `location`, `contentType` and `headers`. It also has optional `createdAt` and `updatedAt`.
- `IdempotencyRecordModel` — `Model<IdempotencyRecordDocument>` type alias.
- `idempotencyRecordSchema` (not exported) — `key`, `caller`, `fingerprint` and `state` are required, and `state` defaults to `'in_flight'`. `body` and `headers` use `Schema.Types.Mixed`. Timestamps are enabled.
- Unique index `idempotency_key_caller_unique` on `{ key, caller }` — acts as the lock. An E11000 collision is the signal that sends `idempotency.ts` into its in-flight/replay/mismatch branch, not an error to surface.
- TTL index `idempotency_createdAt_ttl` on `createdAt`, with `expireAfterSeconds = retentionHours * HOUR_SECONDS`.
- `idempotencyRecordModel` — the exported model, registered as `IdempotencyRecord` (collection `idempotencyrecords`).

## Relationships
- `@infrastructure/http/config` — `idempotencyConfig().NODE_IDEMPOTENCY_RETENTION_HOURS` supplies the retention window.
- `@domain-primitives/time` — `HOUR_SECONDS` converts retention hours to TTL seconds.
- `idempotency.ts` — the middleware that consumes this model and the record states.
- Tests: `tests/contract/idempotency.test.ts`, `tests/integration/idempotency-caller-scope.test.ts`, `tests/integration/idempotency-server-fault.test.ts`, `tests/unit/infrastructure/http/middlewares/idempotency-retention.test.ts` and `tests/unit/infrastructure/http/middlewares/idempotency.test.ts` cover the model's behavior through the middleware.

## Notes
- Retention is read once at import time. Changing `NODE_IDEMPOTENCY_RETENTION_HOURS` and restarting **fails the boot**, because Mongo will not change an existing TTL index's `expireAfterSeconds` in place. Run `npm run db:sync`, which drops and rebuilds the index.
- `status` and `body` are absent until the guarded handler answers (state `in_flight`).
- `contentType` is absent when Express's JSON default applied.
- `headers` holds a flat name-to-value map of replayable headers (`Retry-After`, `WWW-Authenticate`, `Allow`), and `location` holds the `Location` header from a 201.
- The TTL is meant to outlast client retry backoff, and a record is not a durable record of the write itself.
