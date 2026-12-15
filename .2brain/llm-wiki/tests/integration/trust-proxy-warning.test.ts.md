---
source: tests/integration/trust-proxy-warning.test.ts
source_sha256: b52ad6a88f395d090b2e07889af374af5ad4d994d6249e01a7cbefa4a5d197bf
context_sha256: 9a4606855b45d465d946bcb234aeb1ea82e1a0b70bb5a19a61a32ccf98dc7ebf
generated_at: 2026-12-14T13:17:51.348520+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/integration/trust-proxy-warning.test.ts

## Purpose
An integration test that checks the one proxy misconfiguration the app warns about. It is the case express-rate-limit reports itself: an `X-Forwarded-For` header arrives while `NODE_TRUST_PROXY_HOPS` is `0`. A proxy sits in front, nobody counted it, and every caller shares one rate-limit bucket. The test confirms the warning goes out through the app logger.

## Key elements
- **`describe('a forwarded address while trust proxy is off')`** – the only suite. It holds a single test.
- **Test `is reported through the app logger, once, naming the header`**:
  - Spies on `logger.error` with a no-op implementation.
  - Sends three requests, each with a forged `X-Forwarded-For`: `GET /livez` (203.0.113.5), `GET /` (203.0.113.5), then `GET /` (198.51.100.9).
  - Filters the `error` calls for string messages starting with `rate-limit: express-rate-limit`.
  - Restores the spy.
  - Asserts exactly one such report, and that its second argument contains `X-Forwarded-For`.

## Relationships
- **`src/infrastructure/adapters/logger.ts`** – supplies the `logger` whose `error` method is spied on. The test asserts the library's warning is routed through it.
- **`tests/support/api.ts`** – supplies `api()` (imported as `@tests/api`), which issues the HTTP requests against the app.

## Notes
- express-rate-limit checks **once per limiter**, on the first request that reaches it. The first request in this file must therefore be the forged one. That is why the test file sends the header from its very first call.
- The probes (`/livez`, `/readyz`) are skipped by the global budget before that check. The `/livez` request therefore cannot use up the one-time check, and a container healthcheck never uses it up either.
- The "once" assertion relies on the second `GET /` not producing another report.
- Background on this behavior is in `docs/understand/security.md#trust-proxy-and-the-two-ways-to-get-it-wrong`.
