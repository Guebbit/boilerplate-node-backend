---
source: tests/integration/security-middleware.test.ts
source_sha256: 4e1af1bd984b3b1ecfab7866ea2a769f94db6e1fb2a7e03d9841ea1ca9a43746
context_sha256: d284f9c796aede50737119f6087ecefc99270e5eceb1d8200c02220cdc571f63
generated_at: 2026-12-14T13:16:49.197565+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/integration/security-middleware.test.ts

## Purpose
Integration tests for properties of `src/app/security.ts` that no other test asserts. They check that helmet's headers reach an ordinary API response, that a spoofed `X-Forwarded-For` does not give a caller a fresh rate-limit bucket when `NODE_TRUST_PROXY_HOPS` is `0`, how static files are cached and rate-limited, and that CORS headers allow `Idempotency-Key` and expose the rate-limit headers. The tests use the real, fully-wired app instead of a synthetic harness. A synthetic app could not show that `security.ts` applied `NODE_TRUST_PROXY_HOPS`.

## Key elements
- `remainingOf(response)`: parses the `r=` value of the `"global"` item in the draft-11 `RateLimit` header. If the header is missing, the result is not a number, and the tests check this with `toBeNaN`.
- `describe('helmet')`: requests `/` and expects `x-content-type-options: nosniff` and an `x-frame-options` header. It also expects no `x-powered-by`. It deliberately does not assert the full header set, because that would break on every helmet upgrade.
- `describe('trust proxy')`: sends two requests with different forged `X-Forwarded-For` values. It expects the global `remaining` count to drop by exactly one, which shows both requests used the same bucket (the real socket address).
- `describe('static files')`:
  - `beforeAll` writes two small placeholder PNG fixtures, one under `images/` and one under `favicon/`, in `NODE_PUBLIC_PATH`. `afterAll` removes the whole directory.
  - A static request is not charged against the rate-limit budget.
  - Images get `Cache-Control: public, max-age=31536000, immutable`.
  - Fixed-name assets such as the favicon get `public, max-age=86400`.
- `describe('CORS')`: uses the first entry of `NODE_CORS_ORIGIN`, or `http://localhost:8080` if unset. It sends a preflight `OPTIONS /notes` and checks that `access-control-allow-headers` includes `idempotency-key`. It also checks that `access-control-expose-headers` includes `Retry-After` and `RateLimit-Policy`.

## Relationships
- `tests/support/api.ts`: provides `api()`, which every test uses to send requests to the real app.
- `src/infrastructure/config/store.ts`: provides `currentEnvironment()`. It is used to read `NODE_PUBLIC_PATH`, where the static fixtures are written, and `NODE_CORS_ORIGIN`, which supplies the origin for the CORS test.

## Notes
- The static-file path under `helmet` is covered separately by `upload-security.test.ts`. This file covers only the ordinary JSON path.
- The static-file tests write into a per-file sandbox (`tests/support/file-sandbox.ts`) that is empty until the `beforeAll` runs.
- The trust-proxy and static-budget tests both depend on the exact decrement of one in `remaining`. Any other request in between would break them.
- Rationale is documented in `docs/understand/security.md#trust-proxy-and-the-two-ways-to-get-it-wrong`.
