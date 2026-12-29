---
source: src/infrastructure/http/middlewares/idempotency-model.ts
source_sha256: 662fa0a332c9d39627ed3d281006dbae4a296fe6a8cc9957e9a02f4fed887d82
context_sha256: f3d6de2d9d0da710f05422c3e5f5ccf1bf9cb70f7988106032153bf8a0773e91
generated_at: 2026-12-29T06:06:14.313411+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/http/middlewares/idempotency-model.ts

## Purpose
Defines the Mongoose schema and model for the idempotency ledger. It holds one document per `(key, caller)`, recording a retried write's fingerprint and, once the handler has answered, its outcome. The read/write flow built on it lives in `idempotency.ts`. The file is infrastructure-owned rather than module-owned, because the collection belongs to no domain. `rate-limit.ts`'s store is under the same exception.

## Key elements
- `IdempotencyRecordState`: the type `'in_flight' | 'done'`, derived from the private `IDEMPOTENCY_RECORD_STATES` tuple. The same tuple supplies the schema's `enum`.
- `IdempotencyRecordDocument`: the document interface. Its fields are:
  - `key`, `caller`, `fingerprint` and `state`.
  - Optional response fields, absent until the handler answers: `status`, `body`, `location` (the `Location` header a 201 sent), `contentType` and `headers` (a name-to-value map of replayable headers).
  - Timestamps `createdAt` and `updatedAt`.
- `IdempotencyRecordModel`: the `Model<IdempotencyRecordDocument>` type.
- `idempotencyRecordModel`: the exported model, named `IdempotencyRecord`, stored in the collection `idempotencyrecords`.
- Schema details:
  - `key`, `caller`, `fingerprint` and `state` are required. `state` defaults to `'in_flight'`.
  - `body` and `headers` use `Schema.Types.Mixed`, because body shape varies per route and headers form a flat string map.
  - `timestamps: true` is set.
- Indexes:
  - `idempotency_key_caller_unique`: a unique index on `{key, caller}` that acts as the lock. An E11000 collision on insert is the signal `idempotency.ts` uses to enter its in-flight/replay/mismatch branch, not an error to surface.
  - `idempotency_createdAt_ttl`: a TTL index on `createdAt`. Its expiry is `retentionHours * HOUR_SECONDS`.

## Relationships
- `@infrastructure/http/config`: `idempotencyConfig().NODE_IDEMPOTENCY_RETENTION_HOURS` is read once at import time to set the retention window.
- `@domain-primitives/time`: supplies `HOUR_SECONDS`, which converts retention hours to the TTL's seconds.
- `idempotency.ts`: the middleware that consumes the model and the record state. The document comments also point to its `REPLAYED_HEADERS`.
- The unit tests (`idempotency.test.ts`, `idempotency-retention.test.ts`), the integration tests (`idempotency-caller-scope.test.ts`, `idempotency-server-fault.test.ts`) and the contract tests (`idempotency.test.ts`, `webhooks.contract.test.ts`) are related to this file in the dependency graph.

## Notes
- Retention is read at import time. Changing `NODE_IDEMPOTENCY_RETENTION_HOURS` and restarting fails the boot, because Mongo won't change an existing TTL index's `expireAfterSeconds` in place. Run `npm run db:sync` to drop and rebuild the index.
- The ledger is not a durable record of the write. Retention is meant to outlast client retry backoff, and nothing more.
- `Retry-After` is never among the stored replayable headers.
- `contentType` is absent when Express's JSON default applied.
