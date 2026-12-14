---
source: tests/integration/trust-proxy-warning.test.ts
source_sha256: b52ad6a88f395d090b2e07889af374af5ad4d994d6249e01a7cbefa4a5d197bf
context_sha256: 9a4606855b45d465d946bcb234aeb1ea82e1a0b70bb5a19a61a32ccf98dc7ebf
generated_at: 2026-12-14T08:42:36.865504+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/integration/trust-proxy-warning.test.ts

## Purpose
Integration test verifying that express-rate-limit's one proxy-misconfiguration warning is surfaced through the app logger. The warning fires when an `X-Forwarded-For` header arrives while `NODE_TRUST_PROXY_HOPS` is `0`. In that case a proxy sits in front of the app but isn't counted, so all callers share a single rate-limit bucket.

## Key elements
- `describe('a forwarded address while trust proxy is off')` — the single suite, with one test: "is reported through the app logger, once, naming the header".
- `jest.spyOn(logger, 'error')` — silences and captures `logger.error` calls; restored with `mockRestore()` before the assertions.
- Three requests, each with a forged `X-Forwarded-For`:
  1. `GET /livez` (`203.0.113.5`)
  2. `GET /` (`203.0.113.5`)
  3. `GET /` (`198.51.100.9`)
- Filter and assertions: keeps calls whose first argument is a string starting with `rate-limit: express-rate-limit`. It expects exactly one such call, and that call's second argument must contain `X-Forwarded-For`.

## Relationships
- `src/infrastructure/adapters/logger.ts` — supplies the `logger` whose `error` method is spied on. This shows the library's warning is routed through the app logger.
- `tests/support/api.ts` — supplies `api()` (imported as `@tests/api`), used to issue HTTP requests against the app.

## Notes
- Order matters. The library checks only once per limiter, on the first request that reaches it. The forged request therefore has to be the first one in this file, because the check happens on that first request.
- The `/livez` and `/readyz` probes are skipped by the global budget before that check runs. That is why the `/livez` request doesn't use up the check, and why a container healthcheck won't either.
- The second and third requests confirm the warning is not repeated, even with a different forwarded address.
- Background is documented in `docs/understand/security.md#trust-proxy-and-the-two-ways-to-get-it-wrong`.
