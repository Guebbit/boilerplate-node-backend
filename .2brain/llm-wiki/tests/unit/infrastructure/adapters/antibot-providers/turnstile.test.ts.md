---
source: tests/unit/infrastructure/adapters/antibot-providers/turnstile.test.ts
source_sha256: 1eddbc296a5e4e643109cb96b39d09cfba4ad0218ebc59bd754f0d52964ff5b8
context_sha256: 4bd2162106dccaa075e68d00b00c1c3fe1b52a918f9d90c148ebac42149d7027
generated_at: 2026-12-14T13:38:25.505191+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/adapters/antibot-providers/turnstile.test.ts

## Purpose
Unit tests for `turnstileProvider.verify`. They check that the provider returns `'ok'` only when Cloudflare passes the token and `'refused'` otherwise. They also check that each refusal is logged at a level that shows whose fault it is: the deployment's secret (`error`), Cloudflare or the network (`warn`), or only the visitor (nothing).

## Key elements
- `spies()`: helper that mocks `logger.warn` and `logger.error` with no-op implementations and returns both spies.
- `beforeEach`: sets `NODE_ANTIBOT_PROVIDER=turnstile` and `NODE_ANTIBOT_TURNSTILE_SECRET=the-deployment-secret` through `setEnvironment`.
- Test cases, with `globalThis.fetch` mocked in each:
  - **Success** (`{ success: true }`): resolves `'ok'` and logs nothing.
  - **Secret codes** (`missing-input-secret`, `invalid-input-secret`): `'refused'`, one `error` call with the message `Turnstile refused the deployment secret` and `{ provider, errorCodes }`, and no `warn` call. The logged calls must not contain the visitor token or the secret.
  - **Visitor codes** (`missing-input-response`, `invalid-input-response`, `timeout-or-duplicate`): `'refused'` with no `warn` or `error` calls.
  - **Service codes** (`bad-request`, `internal-error`): `'refused'`, with `warn('Turnstile verification failed', { provider, errorCodes })` and no `error` call.
  - **Malformed `error-codes`** (a string, not an array): treated as `[]`, so it warns with `errorCodes: []`.
  - **Non-2xx response** (503): `'refused'`, with `warn` carrying `{ provider, status: 503 }`.
  - **Network failure** (`fetch` rejects): `'refused'`, with `warn` carrying `{ provider, error: cause }`.

## Relationships
- Tests `turnstileProvider` from `src/infrastructure/adapters/antibot-providers/turnstile.ts` and calls its `verify(token)` method.
- Spies on `logger` from `src/infrastructure/adapters/logger.ts` and asserts on its `warn` and `error` calls.
- Uses `setEnvironment` from `tests/support/environment.ts` (imported as `@tests/environment`) to configure the provider and secret.

## Notes
- The verdict is the same (`'refused'`) in every failure case. The tests differ only in the log level and payload.
- Cloudflare is stubbed by mocking `globalThis.fetch` to resolve with JSON `Response` objects (or reject), so no real network calls are made.
