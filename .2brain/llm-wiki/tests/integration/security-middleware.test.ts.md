---
source: tests/integration/security-middleware.test.ts
source_sha256: 4e1af1bd984b3b1ecfab7866ea2a769f94db6e1fb2a7e03d9841ea1ca9a43746
context_sha256: d284f9c796aede50737119f6087ecefc99270e5eceb1d8200c02220cdc571f63
generated_at: 2026-12-14T08:42:24.380511+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/integration/security-middleware.test.ts

## Purpose
Integration tests for properties of `src/app/security.ts` that no other test asserts: helmet headers on an ordinary API response, no fresh rate-limit bucket from a spoofed `X-Forwarded-For` when `NODE_TRUST_PROXY_HOPS` is `0`, static-file caching and rate-limit exemption, and CORS headers. It drives the real, fully-wired app, because only that shows the security module applied the config itself rather than testing `express-rate-limit`'s own behavior.

## Key elements
- `remainingOf(response)`: parses the global budget's `r=` value from the draft-11 `RateLimit` header (`"global";r=…;t=…`). If the header is missing, the result is not a number, which the trust-proxy test guards with `toBeNaN`.
- `describe('helmet')`: `GET /` should have `x-content-type-options: nosniff` and an `x-frame-options` header, and no `x-powered-by`. It is deliberately a single case rather than a full-set assertion, so it doesn't break on every helmet upgrade.
- `describe('trust proxy')`: sends two `GET /` requests with different forged `X-Forwarded-For` values. It expects `remaining` to drop by exactly one, which shows both requests spent the same bucket (the real socket address).
- `describe('static files')`:
  - `beforeAll` writes a digested image fixture under `images/` and a fixed-name icon fixture under `favicon/`, both inside `NODE_PUBLIC_PATH`. `afterAll` removes the directory.
  - Requesting a static file does not consume the request budget.
  - Images get `Cache-Control: public, max-age=31536000, immutable`.
  - Fixed-name assets such as the favicon get `public, max-age=86400`.
- `describe('CORS')`: sends a preflight `OPTIONS /notes` with `Access-Control-Request-Headers: idempotency-key`. It expects `idempotency-key` in `access-control-allow-headers`, and `Retry-After` and `RateLimit-Policy` in `access-control-expose-headers` on a `GET /`.

## Relationships
- `tests/support/api.ts`: provides `api()` (imported as `@tests/api`), the HTTP client used for every request against the real app.
- `src/infrastructure/config/store.ts`: `currentEnvironment()` supplies `NODE_PUBLIC_PATH`, where the static fixtures are written, and `NODE_CORS_ORIGIN`, from which the CORS test takes its first origin (default `http://localhost:8080`).

## Notes
- The trust-proxy test depends on `NODE_TRUST_PROXY_HOPS=0`, described as the test and production default. A synthetic app using Express defaults would pass whether or not the security code ran.
- The rate-limit assertions assume the global limiter is keyed on `request.ip` and mounted ahead of every route.
- The static-files fixtures live in this file's own sandbox (`tests/support/file-sandbox.ts`), which is empty until `beforeAll` runs.
- The static asset path is also covered by another test file, which exercises a deliberately relaxed `Cross-Origin-Resource-Policy`. This file covers the ordinary JSON path.
- See `docs/understand/security.md#trust-proxy-and-the-two-ways-to-get-it-wrong` for background.
