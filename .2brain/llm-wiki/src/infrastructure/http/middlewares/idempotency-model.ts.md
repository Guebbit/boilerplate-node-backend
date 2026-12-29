---
source: src/infrastructure/http/middlewares/idempotency-model.ts
source_sha256: 662fa0a332c9d39627ed3d281006dbae4a296fe6a8cc9957e9a02f4fed887d82
context_sha256: cd4ec09ca08e8c1e676d91fb32ed5e2e668e298af32c874bd0886f5ebadd8214
generated_at: 2026-12-29T05:18:09.557141+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/http/middlewares/idempotency-model.ts

## Purpose
Defines the Mongoose schema and model for the idempotency ledger. It stores one document per `(key, caller)` pair. Each document holds a retried write's fingerprint and, once the guarded handler has answered, that response. The read/write flow lives in `idempotency.ts`. The file is infrastructure-owned instead of belonging to a module, because the collection belongs to no domain. The same exception applies to `rate-limit.ts`'s store.

## Key elements
- `IdempotencyRecordState` is the type `'in_flight' | 'done'`. It is derived from the `IDEMPOTENCY_RECORD_STATES` constant, which also feeds the schema `enum`.
- `IdempotencyRecordDocument` is the document interface:
  - Always present: `key`, `caller`, `fingerprint` and `state`.
  - Optional until the handler answers: `status`, `body`, `location`, `contentType` and `headers`.
  - `headers` is a name-to-value map of replayable headers. `Retry-After` is never one of them.
  - Mongoose timestamps add `createdAt` and `updatedAt`.
- `IdempotencyRecordModel` is the `Model` type for that document.
- `idempotencyRecordModel` is the exported model, named `IdempotencyRecord`, which uses the `idempotencyrecords` collection.
- Schema details:
  - `state` defaults to `'in_flight'`.
  - `body` and `headers` use `Schema.Types.Mixed`, because body shape varies per route.
- Indexes:
  - `idempotency_key_caller_unique` is a unique index on `{ key, caller }`. It acts as the lock. An insert that collides on E11000 is read by `idempotency.ts` as the signal to branch into in-flight, replay or mismatch handling, not surfaced as a database error.
  - `idempotency_createdAt_ttl` is a TTL index on `createdAt`. Its `expireAfterSeconds` is `retentionHours * HOUR_SECONDS`.

## Relationships
- `src/infrastructure/http/config.ts`: `idempotencyConfig().NODE_IDEMPOTENCY_RETENTION_HOURS` is read at import time to set the TTL.
- `src/domain-primitives/time.ts`: `HOUR_SECONDS` converts the retention hours to seconds.
- `src/infrastructure/http/middlewares/idempotency.ts`: the middleware that builds on this schema. It uses the unique-index collision and branches on `state`. The `REPLAYED_HEADERS` list that governs `headers` is defined there.
- Tests: `tests/contract/idempotency.test.ts`, `tests/integration/idempotency-caller-scope.test.ts`, `tests/integration/idempotency-server-fault.test.ts`, `tests/unit/infrastructure/http/middlewares/idempotency-retention.test.ts` and `tests/unit/infrastructure/http/middlewares/idempotency.test.ts` cover the ledger and its middleware.

## Notes
- The retention window is read once at import time. Changing `NODE_IDEMPOTENCY_RETENTION_HOURS` and restarting fails the boot, because Mongo will not change an existing TTL index's `expireAfterSeconds` in place. Run `npm run db:sync`, which drops and rebuilds the index.
- The ledger is not meant to be a durable record of the write. The retention window is meant to outlast client retry backoff and no more.
- `contentType` is absent when Express's JSON default applied.
- `location` holds the `Location` header from a 201, so a replayed response looks like the original.
