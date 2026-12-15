---
source: tests/unit/infrastructure/http/middlewares/idempotency.test.ts
source_sha256: 8d21aea1adbdfee7de13bb3ddae8465461ba4e5deec56f138ab295cf2c9c1de9
context_sha256: 4c4bea673146160622005f01ecd04e414c839a05d1ddc4fd2c5bb1e75d86f15b
generated_at: 2026-12-14T13:47:30.946318+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/http/middlewares/idempotency.test.ts

## Purpose
Unit tests for the `idempotencyKey` middleware, focused on its request fingerprint. Logically equal bodies must produce the same fingerprint, and different bodies must not. The tests assert through the calls the middleware makes to the ledger model (`create`, `updateOne`, `findOne`), with `idempotency-model` mocked so no database is needed. Real-database outcomes (409/422/replay) are covered in `tests/contract/idempotency.test.ts`.

## Key elements
- **`jest.mock` of `idempotency-model`**: replaces `idempotencyRecordModel` with `create`, `updateOne` and `findOne` stubs. `updateOne` and `findOne` resolve to `null`/`undefined` by default through chained `exec`/`lean`.
- **`create` / `updateOne` / `findOne`**: typed `jest.Mock` handles on the mocked model. `beforeEach` resets `create` and makes it resolve.
- **`flush`**: awaits `setImmediate` so the mocked promise chain settles before assertions.
- **`makeRequest(key, body, path)`**: builds a stub `Request` with only the fields the middleware reads. These are the `idempotency-key` header, `POST` method, `route.path`, `params`, `caller` (tenant scope), `body` and `ip`.
- **`fingerprintOfFirstClaim`**: runs a first claim for `key-1` and `{a: 1}` and returns the stored fingerprint.
- **`collideWithInFlight(fingerprint, ageMs)`**: makes `create` reject with a duplicate-key error (`code: 11000`). `findOne` then returns an `in_flight` record last updated `ageMs` ago.
- **Test group `idempotencyKey`**, in the visible part of the file:
  - Fingerprint is the same regardless of top-level or nested key order.
  - Fingerprint differs when a value changes.
  - Fingerprint is not a bare SHA-256 of the body, so a password in the body can't be guessed from a dump. The fingerprint matches `/^[\da-f]{64}$/`.
  - Two resources behind the same route template get different fingerprints.
  - With no key, the middleware calls `next()` and never touches the ledger.
  - Keys outside the allowed length/character class are refused with 422 `VALIDATION_ERROR`.
  - Malformed quoted keys (`"abc`, `""`, `"abc"x` and similar) are refused with 422. The quoted form `"abc"` claims the same record as `abc`.
  - A body containing an own `__proto__` key (top level, nested, or in an array) is refused with 422 before the ledger is touched. A merely proto-like key is accepted.
  - If the replay lookup fails after a collision, the error goes to `next(error)`.
  - If the colliding record has vanished (TTL reclaimed it), the create is retried once.

## Relationships
- **`src/infrastructure/http/middlewares/idempotency.ts`**: the module under test. It supplies `idempotencyKey`, `registerOutcomeUnknownSink`, `requireIdempotencyKey`, `settleIdempotencyMarks` and the `OutcomeUnknownSink` type.
- **`src/infrastructure/http/middlewares/idempotency-model.ts`**: fully mocked, so tests never touch a database.
- **`src/infrastructure/http/response.ts`**: `rejectResponse` is imported.
- **`src/infrastructure/adapters/logger.ts`**: `logger` is imported.
- **`tests/support/stub.ts`** (`asStub`) and **`tests/support/express.ts`** (`makeResponseStub`): build the typed request and response stubs.

## Notes
- `__proto__` fixtures are built with `JSON.parse` on a string. An object literal would set the prototype instead of creating an own key, which is how Express's body parser produces it.
- The file notes that `canonicalize` (`@guebbit/js-toolkit` 2.2.0) silently drops an own `__proto__` key. This is why such bodies are rejected up front instead of fingerprinted.
- Tests only inspect `create`'s arguments (`key`, `fingerprint`), not the fingerprint's exact bytes.
- The `jest.mock` factory comes before the imports of the mocked module.
