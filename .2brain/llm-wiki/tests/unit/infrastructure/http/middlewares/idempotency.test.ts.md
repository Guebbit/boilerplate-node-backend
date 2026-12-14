---
source: tests/unit/infrastructure/http/middlewares/idempotency.test.ts
source_sha256: 8d21aea1adbdfee7de13bb3ddae8465461ba4e5deec56f138ab295cf2c9c1de9
context_sha256: 4c4bea673146160622005f01ecd04e414c839a05d1ddc4fd2c5bb1e75d86f15b
generated_at: 2026-12-14T09:05:02.433177+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/http/middlewares/idempotency.test.ts

## Purpose
Unit tests for the `idempotencyKey` middleware, focused on its request fingerprint: logically equal bodies must yield the same fingerprint and different ones must not. The tests assert through the calls the middleware makes to the ledger model (`idempotencyRecordModel.create`, etc.), with `idempotency-model` mocked so no database is needed. Real-database outcomes (409/422/replay) are covered in `tests/contract/idempotency.test.ts`.

## Key elements
- **Model mock**: `jest.mock` of `idempotency-model` replaces `idempotencyRecordModel` with `create`, `updateOne` and `findOne` mocks. `updateOne` resolves undefined. `findOne` resolves null by default.
- **`create` / `updateOne` / `findOne`**: typed `jest.Mock` aliases for the mocked model methods.
- **`flush`**: awaits `setImmediate` so the mocked `create().then(...)` chain settles before assertions.
- **`makeRequest(key, body, path)`**: builds a stub `Request` with only the fields the middleware reads: `Idempotency-Key` header, POST method, `params`, `caller`, `route`, `path`, `body` and `ip`.
- **`fingerprintOfFirstClaim`**: runs one claim with `key-1` and `{ a: 1 }` and returns the fingerprint passed to `create`.
- **`collideWithInFlight(fingerprint, ageMs)`**: makes `create` reject with a duplicate-key error (`code: 11000`). `findOne` then returns an `in_flight` record last updated `ageMs` ago.
- **`describe('idempotencyKey')`**: resets `create` before each test. Cases visible in this excerpt:
  - Fingerprint is the same regardless of top-level or nested key order.
  - Fingerprint differs when a value changes.
  - Fingerprint differs for two resources behind one route template (different `path`).
  - The stored fingerprint is a 64-hex string and is not a bare sha256 of the body, so a password can't be guessed from a dump.
  - With no key, `next()` is called straight through and the ledger is untouched.
  - An illegal key, or a malformed quoted key (`"abc`, `""`, `"abc"x`, etc.), gets 422 `VALIDATION_ERROR` before the ledger is touched.
  - The quoted form `"abc"` is claimed under the inner value `abc`, the same as the bare form.
  - A body with an own `__proto__` key (top level, nested, or inside an array) is refused with 422 before the ledger is touched.
  - A merely proto-like key (`protoype`, `__proto_`) runs normally.
  - If the lookup after a collision fails, the error is passed to `next(error)`.
  - If the colliding record has vanished (TTL), the create is retried once.
- Imports `registerOutcomeUnknownSink`, `requireIdempotencyKey`, `settleIdempotencyMarks`, `OutcomeUnknownSink`, `logger` and `rejectResponse`. The visible portion doesn't show how they are used.

## Relationships
- `src/infrastructure/http/middlewares/idempotency.ts`: the module under test (`idempotencyKey` and related exports).
- `src/infrastructure/http/middlewares/idempotency-model.ts`: mocked, so `idempotencyRecordModel` is a set of mock functions.
- `tests/support/stub.ts`: supplies `asStub` for casting the partial `Request`.
- `tests/support/express.ts`: supplies `makeResponseStub` for the response, whose `status` and `json` are asserted.
- `src/infrastructure/adapters/logger.ts` and `src/infrastructure/http/response.ts`: imported (`logger`, `rejectResponse`), but their use is outside the visible portion.

## Notes
- `__proto__` bodies are built with `JSON.parse` on a string, as express's body parser does. A literal `{ __proto__: ... }` would set the prototype instead of creating an own key.
- Tests that make two calls use different idempotency keys (`key-1`, `key-2`), so they compare fingerprints rather than hit a collision.
- The collision path is the normal route for a retried request, so lookup failures must go through `next(error)` and not become unhandled rejections.
