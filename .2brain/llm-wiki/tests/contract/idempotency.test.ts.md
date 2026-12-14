---
source: tests/contract/idempotency.test.ts
source_sha256: b1bbfbdf9e4471360f44464a4b41dd1e37bb40652d8df8febf754df18e0e9c8e
context_sha256: 9479e8e0154a5cc1d62f8e9552ae3d4f928b985993ddf9fd2029faf62976a2f9
generated_at: 2026-12-14T08:24:18.436263+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/contract/idempotency.test.ts

## Purpose
Contract test for the `Idempotency-Key` middleware's behaviour against a real database, driven end-to-end through `POST /notes`. That route is opted in to idempotency and stays when the shop module is stripped (hence the `requires-module: notes` header). Pure fingerprinting logic is covered separately in `tests/unit/infrastructure/http/middlewares/idempotency.test.ts`. This file covers the three-way branch on a real key collision.

## Key elements
- `PAYLOAD`: a valid note body (`{ title: 'First note', body: 'Hello' }`) reused for replay cases.
- `bearer` / `beforeEach`: authenticates as the `admin` role before each test and stores the Authorization value.
- `create(body, key?)`: helper that POSTs to `/notes` with the bearer, adding the `Idempotency-Key` header only when `key` is given.
- Test cases (in `describe('Idempotency-Key — POST /notes')`):
  - Same key and same body: the first response is replayed verbatim (201, `idempotent-replayed: true`, equal body), with exactly one ledger row.
  - A replayed refusal (422 from an invalid body) keeps its status and `application/problem+json` type.
  - Same key with a different body: 422 with error code `IDEMPOTENCY_KEY_MISMATCH`.
  - Same key while a request is in flight: 409 with `IDEMPOTENCY_IN_FLIGHT`.
  - A malformed key (`'has a space'`): 422, and no ledger row is written.
  - No key: the request runs normally (201) and the ledger stays empty.

## Relationships
- `src/infrastructure/http/middlewares/idempotency-model.ts`: supplies `idempotencyRecordModel`, which the tests use to count ledger rows (`countDocuments`) and to force a record's `state` to `'in_flight'`.
- `tests/support/contract.ts`: imported for side effects via `@tests/contract`.
- `tests/support/http.ts`: provides `api()` (HTTP client for the requests) and `authenticateAsRole()` (obtains the bearer).
- `tests/support/setup-test-db.ts`: `setupTestDb()` is called at module level to provide the real test database.

## Notes
- The 409 in-flight case is simulated. The test makes a request that finishes (state `'done'`), then updates its ledger record to `'in_flight'`. It does this because a true race would need two concurrent sockets.
- Several assertions rely on the ledger row count to show that a replay does not create a second record (and, per the inline comment, not a second note).
- Each test uses a distinct key string.
