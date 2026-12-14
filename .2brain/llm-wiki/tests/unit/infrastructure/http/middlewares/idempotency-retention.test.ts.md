---
source: tests/unit/infrastructure/http/middlewares/idempotency-retention.test.ts
source_sha256: 04a1ab3de09a37d904a82b208f33607d99abeee3f9706cedec252e8f8f818efb
context_sha256: f3d9c026eecafb39fd1d7116232ee6024aa26b0358d00b188423b4a7b67b26ce
generated_at: 2026-12-14T09:04:44.784466+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/http/middlewares/idempotency-retention.test.ts

## Purpose
A unit test that pins the retention window of the idempotency ledger: how long a key is remembered. It guards the number clients rely on when they retry a request a day later and expect a replayed response rather than a second write.

## Key elements
- `describe('the idempotency ledger retention')`: the only test suite in the file.
- `it('remembers a key for 24 hours by default')`: reads the Mongoose schema's indexes with `idempotencyRecordModel.schema.indexes()`, finds the first index whose options define `expireAfterSeconds` (the TTL index), and asserts the value equals `24 * 60 * 60` (86,400 seconds).

## Relationships
- Imports `idempotencyRecordModel` from `src/infrastructure/http/middlewares/idempotency-model.ts` (via the `@infrastructure` alias) and inspects its schema's declared indexes. The test checks the model definition only.

## Notes
- It only inspects schema metadata, so it needs no database connection.
- If the model has no TTL index, `ttl` is `undefined` and the assertion fails, because `ttl?.[1].expireAfterSeconds` is then `undefined` rather than 86,400.
- The test finds the first index with `expireAfterSeconds` defined. If a second TTL index were added, only the first would be checked.
- "By default" in the test name suggests the window may be configurable, but the file only checks the default value.
