---
source: src/infrastructure/http/middlewares/idempotency-model.ts
source_sha256: 30bceb732417a41f2f81c4a9687eaaceb35bcb9dd7445599d51263a798e00162
context_sha256: cd4ec09ca08e8c1e676d91fb32ed5e2e668e298af32c874bd0886f5ebadd8214
generated_at: 2026-12-14T10:42:09.929734+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/http/middlewares/idempotency-model.ts

## Purpose
Defines the Mongoose schema and model for the idempotency ledger: one document per `(key, caller)` that stores a retried write's fingerprint and, once the handler has answered, its outcome. It is infrastructure-owned rather than belonging to a domain module, the same exception `rate-limit.ts`'s store follows, because the collection belongs to no domain. The read/write flow built on it lives in `idempotency.ts`.

## Key elements
- `IdempotencyRecordState` — the union `'in_flight' | 'done'`, derived from the `IDEMPOTENCY_RECORD_STATES` constant. That constant also feeds the schema's `enum`.
- `IdempotencyRecordDocument` — the document interface: `key`, `caller`, `fingerprint`, `state`, and the optional stored response (`status`, `body`, `location`, `contentType`, `headers`), plus `createdAt`/`updatedAt`.
- `IdempotencyRecordModel` — the `Model<IdempotencyRecordDocument>` type.
- `idempotencyRecordModel` — the exported model, named `IdempotencyRecord`, with collection `idempotencyrecords`.
- Schema details:
  - `state` defaults to `'in_flight'`.
  - `body` and `headers` use `Schema.Types.Mixed`.
  - `timestamps: true`.
- Unique index `idempotency_key_caller_unique` on `{ key, caller }`. It acts as the lock: an insert either succeeds or collides on E11000.
- TTL index `idempotency_createdAt_ttl` on `createdAt`, with `expireAfterSeconds = retentionHours * HOUR_SECONDS`.

## Relationships
- `src/infrastructure/http/config.ts` — `idempotencyConfig().NODE_IDEMPOTENCY_RETENTION_HOURS` sets the retention window.
- `src/domain-primitives/time.ts` — `HOUR_SECONDS` converts retention hours to seconds for the TTL index.
- `src/infrastructure/http/middlewares/idempotency.ts` — the consumer. It treats an E11000 on insert as the signal to take the in-flight/replay/mismatch branch, and it branches on `state`.
- Tests: `tests/contract/idempotency.test.ts`, `tests/integration/idempotency-caller-scope.test.ts`, `tests/integration/idempotency-server-fault.test.ts`, `tests/unit/infrastructure/http/middlewares/idempotency.test.ts` and `tests/unit/infrastructure/http/middlewares/idempotency-retention.test.ts` exercise the ledger and its retention through the middleware.

## Notes
- The retention value is read once at import time. Changing `NODE_IDEMPOTENCY_RETENTION_HOURS` and restarting fails the boot, because Mongo will not change an existing TTL index's `expireAfterSeconds` in place. Run `npm run db:sync` to drop and rebuild the index.
- `status` and `body` are absent until the guarded handler answers. `location`, `contentType` and `headers` (`Retry-After`, `WWW-Authenticate`, `Allow`) are stored so a replay looks like the original response.
- The ledger is not meant to be a durable record of the write itself.
