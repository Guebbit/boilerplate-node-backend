---
source: tests/contract/idempotency.test.ts
source_sha256: fbb41907aebe1c63fee813c67ecbdc3ccb2733705c32ca85c0976cf7bcf84e79
context_sha256: 968122a7f7011082e9d1970295f4802c3a6ff655d297292f8cf3472b0763f5cf
generated_at: 2026-12-14T12:49:52.429289+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/contract/idempotency.test.ts

## Purpose
Contract test of the `Idempotency-Key` middleware against a real database, driven through `POST /notes`. That route is opted in to idempotency and stays in the build when the shop module is stripped (`requires-module: notes`). The pure fingerprinting logic is covered by a separate unit test. This file covers the three-way branch (replay, mismatch, in-flight) on a real collision.

## Key elements
- `PAYLOAD`: a valid note body (`{ title, body }`) that the replay cases repeat.
- `bearer` and the `beforeEach` hook: sign in as the `editor` role before each test. The comment says one account per test, because a second account at the same address is refused.
- `create(body, key?)`: sends an authenticated `POST /notes`. It sets the `Idempotency-Key` header only when `key` is given.
- Test cases, in the `Idempotency-Key — POST /notes` suite:
  - Same key and same body replays the first 201 response. The replay carries an `idempotent-replayed: true` header and an identical body. There is one ledger row.
  - A replayed validation failure comes back as 422 with `application/problem+json` and the same body as the first response.
  - Same key with a different body gives 422 with code `IDEMPOTENCY_KEY_MISMATCH`.
  - A key whose record is in `in_flight` state gives 409 with code `IDEMPOTENCY_IN_FLIGHT`.
  - A malformed key (`'has a space'`) gives 422, and no ledger row is written.
  - No key means the request runs normally (201) and leaves no ledger row.

## Relationships
- `src/infrastructure/http/middlewares/idempotency-model.ts`: supplies `idempotencyRecordModel`. The tests use it to count ledger rows and to flip a record's `state` to `in_flight` directly.
- `tests/support/setup-test-db.ts`: `setupTestDb()` sets up the real test database for the suite.
- `tests/support/http.ts`: supplies `api()` for the request agent and `authenticateAsRole()` for the editor bearer token.
- `tests/support/contract.ts`: imported for side effects only (`@tests/contract`).
- `tests/support/api.ts`: not imported directly by this file.

## Notes
- The 409 case does not use real concurrency. After a completed request, the test forces the ledger record back to `in_flight`. This simulates a racing request without two concurrent sockets.
- The replay test checks `countDocuments` equals 1. The comment says this confirms the write ran only once.
