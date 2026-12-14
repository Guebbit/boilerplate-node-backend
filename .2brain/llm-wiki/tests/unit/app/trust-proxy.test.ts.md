---
source: tests/unit/app/trust-proxy.test.ts
source_sha256: f10dcbad484f900e6fb16fcb5036bbfbc6504bfa81c7fe39fb625964d2965f34
context_sha256: b196fc99afee1b16ce40047b7aab137753d5eb5780cf788a052366000a486a68
generated_at: 2026-12-14T08:54:37.851033+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/app/trust-proxy.test.ts

## Purpose
Unit test that pins down the `trust proxy` value `installSecurity` sets on an Express app from `NODE_TRUST_PROXY_HOPS`. The value must be a hop count, and `false` (not `0`) when no proxy is in front. This matters because express-rate-limit checks `=== false` to detect that trust proxy is off, and only then notices an `X-Forwarded-For` header from an uncounted proxy. The warning itself is tested in `tests/integration/trust-proxy-warning.test.ts`.

## Key elements
- `trustProxyFor(hops)`: helper that sets `NODE_TRUST_PROXY_HOPS` through `setEnvironment`, creates a fresh Express app, calls `installSecurity(app)`, and returns `app.get('trust proxy')`.
- `describe('installSecurity trust proxy')`, with two cases:
  - `'0'` yields exactly `false` (`toBe(false)`, so `0` fails).
  - `1`, `2` and `3` (via `it.each`) yield the same number, passed as a string and expected back as a number.

## Relationships
- `src/app/security.ts`: provides `installSecurity`, the function under test (imported as `@app/security`).
- `tests/support/environment.ts`: provides `setEnvironment`, which sets the env var before each app is built (imported as `@tests/environment`).

## Notes
- The test builds a new Express app per call, so cases don't share state.
- Only the `trust proxy` app setting is checked. Rate-limiter behavior is out of scope here.
