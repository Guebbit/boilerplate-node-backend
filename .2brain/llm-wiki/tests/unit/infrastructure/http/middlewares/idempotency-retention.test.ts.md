---
source: tests/unit/infrastructure/http/middlewares/idempotency-retention.test.ts
source_sha256: 04a1ab3de09a37d904a82b208f33607d99abeee3f9706cedec252e8f8f818efb
context_sha256: f3d9c026eecafb39fd1d7116232ee6024aa26b0358d00b188423b4a7b67b26ce
generated_at: 2026-12-14T13:47:21.061531+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/http/middlewares/idempotency-retention.test.ts

## Purpose
A unit test that pins down how long the idempotency ledger remembers a key. The module comment describes this as the TTL index's window, which a client relies on when it retries a request a day later and expects a replay instead of a second write. The test guards that retention number against accidental change.

## Key elements
- `describe('the idempotency ledger retention')`: the single test suite.
- `it('remembers a key for 24 hours by default')`: reads the schema's indexes with `idempotencyRecordModel.schema.indexes()`. It finds the first index whose options define `expireAfterSeconds`, then asserts that value is `24 * 60 * 60` (86,400 seconds).

## Relationships
- Imports `idempotencyRecordModel` from `@infrastructure/http/middlewares/idempotency-model` (`src/infrastructure/http/middlewares/idempotency-model.ts`). The test only inspects the model's schema index definitions. It does not call the middleware or save any records.

## Notes
- The test inspects schema metadata only, so it needs no database connection.
- The lookup returns the first index with `expireAfterSeconds` set. If the schema had no TTL index, `ttl?.[1].expireAfterSeconds` would be `undefined` and the assertion would fail.
- "By default" in the test name refers to the schema's declared TTL. The test doesn't exercise any override.
