---
source: tests/unit/app/trust-proxy.test.ts
source_sha256: f10dcbad484f900e6fb16fcb5036bbfbc6504bfa81c7fe39fb625964d2965f34
context_sha256: b196fc99afee1b16ce40047b7aab137753d5eb5780cf788a052366000a486a68
generated_at: 2026-12-14T13:36:02.983672+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/app/trust-proxy.test.ts

## Purpose
Unit test that pins the `trust proxy` setting `installSecurity` leaves on an Express app for a given `NODE_TRUST_PROXY_HOPS`. The setting must be a hop count, or `false` (not `0`) when no proxy is in front. express-rate-limit checks `=== false` to decide that trust proxy is off, and only then does it notice an `X-Forwarded-For` header from an uncounted proxy.

## Key elements
- `trustProxyFor(hops)` — helper that sets `NODE_TRUST_PROXY_HOPS` through `setEnvironment`, creates a fresh Express app, calls `installSecurity(app)`, and returns `app.get('trust proxy')`.
- Test "is false, not 0, when no proxy is in front" — `'0'` must give strictly `false`.
- `it.each([1, 2, 3])` — each hop count (passed as a string) must come back as the same number.

## Relationships
- `src/app/security.ts` — the unit under test. It exports `installSecurity`, imported as `@app/security`.
- `tests/support/environment.ts` — supplies `setEnvironment`, imported as `@tests/environment`. The test uses it to set `NODE_TRUST_PROXY_HOPS`.

## Notes
- The test checks the value on the app, not the behavior of any proxy or the rate limiter. The header comment says the rate-limit warning itself is covered by a separate integration test.
- A new Express app is created per call, so cases don't share state. The environment is set via `setEnvironment` on each call.
