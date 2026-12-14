---
source: tests/unit/infrastructure/adapters/antibot-providers/turnstile.test.ts
generated_at: 2026-12-14T08:56:33.633539+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/adapters/antibot-providers/turnstile.test.ts

## Purpose
Unit tests for `turnstileProvider.verify`. Every failure to pass a token yields the verdict `'refused'`. The tests pin down what gets logged in each case: an error when the deployment's secret is at fault, a warning when Cloudflare or the network is at fault, and nothing when only the visitor is at fault.

## Key elements
- `spies()`: helper that mocks `logger.warn` and `logger.error` (silenced, returning `logger`) and returns them for assertions.
- `beforeEach`: sets `NODE_ANTIBOT_PROVIDER=turnstile` and `NODE_ANTIBOT_TURNSTILE_SECRET=the-deployment-secret` via `setEnvironment`.
- Test cases, with `globalThis.fetch` mocked in each:
  - `{ success: true }` resolves `'ok'` and logs nothing.
  - Secret codes `missing-input-secret` and `invalid-input-secret` are refused. They log one `error` ("Turnstile refused the deployment secret", with `provider` and `errorCodes`) and no warning. The serialized error calls must not contain the visitor token or the secret.
  - Visitor codes `missing-input-response`, `invalid-input-response` and `timeout-or-duplicate` are refused with no logging at all.
  - Codes `bad-request` and `internal-error` are refused with a `warn` ("Turnstile verification failed", with `provider` and `errorCodes`).
  - An `error-codes` value that is not an array of strings is treated as `[]`, with a warning.
  - A non-2xx response (503) is refused, with a warning carrying `status`.
  - A rejected fetch is refused, with a warning carrying the `error` cause.

## Relationships
- Tests `turnstileProvider` from `src/infrastructure/adapters/antibot-providers/turnstile.ts` through its `verify` method only.
- Spies on the shared `logger` from `src/infrastructure/adapters/logger.ts`, replacing `warn` and `error`.
- Uses `setEnvironment` from `tests/support/environment.ts`, imported as `@tests/environment`, to configure the provider and secret.

## Notes
- No real network calls are made. `fetch` is mocked with responses built by the built-in `Response.json(...)` static method.
- The spies are created inside each test rather than in a shared setup. The file contains no explicit restore or cleanup, so any resetting of mocks would come from global Jest configuration, which is not visible here.
