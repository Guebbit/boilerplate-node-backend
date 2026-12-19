---
source: tests/unit/infrastructure/adapters/antibot-providers/turnstile.test.ts
source_sha256: 1eddbc296a5e4e643109cb96b39d09cfba4ad0218ebc59bd754f0d52964ff5b8
context_sha256: 4bd2162106dccaa075e68d00b00c1c3fe1b52a918f9d90c148ebac42149d7027
generated_at: 2026-12-19T04:45:49.489546+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/adapters/antibot-providers/turnstile.test.ts

## Purpose
Unit tests for `turnstileProvider.verify`, covering every way Cloudflare Turnstile verification can be refused. The verdict is always `'refused'` when Cloudflare doesn't pass the token. What varies is the log level, which signals who is at fault: the deployment (error), Cloudflare or the network (warn), or only the visitor (silent).

## Key elements
- `spies()`: helper that silences and watches `logger.warn` and `logger.error` via `jest.spyOn`.
- `beforeEach`: sets `NODE_ANTIBOT_PROVIDER=turnstile` and `NODE_ANTIBOT_TURNSTILE_SECRET=the-deployment-secret` through `setEnvironment`.
- Success case: `{ success: true }` resolves to `'ok'` and nothing is logged.
- Deployment-secret codes (`missing-input-secret`, `invalid-input-secret`): resolve to `'refused'` and log one `error`, "Turnstile refused the deployment secret", with `{ provider, errorCodes }`. No `warn` is logged. The test asserts the logged calls contain neither the visitor token nor the secret.
- Visitor codes (`missing-input-response`, `invalid-input-response`, `timeout-or-duplicate`): resolve to `'refused'` and log nothing.
- Other codes (`bad-request`, `internal-error`): resolve to `'refused'` and `warn` "Turnstile verification failed" with `{ provider, errorCodes }`. No `error` is logged.
- Malformed `error-codes` (a string rather than an array of strings): treated as `[]`, with a `warn` and `errorCodes: []`.
- Non-2xx HTTP response (503): resolves to `'refused'` and warns with `{ provider, status: 503 }`.
- Network failure (`fetch` rejects): resolves to `'refused'` and warns with `{ provider, error: cause }`.

## Relationships
- Exercises `turnstileProvider` from `src/infrastructure/adapters/antibot-providers/turnstile.ts`, the unit under test.
- Spies on the shared `logger` from `src/infrastructure/adapters/logger.ts` to check log levels and payloads.
- Uses `setEnvironment` from `tests/support/environment.ts` (imported as `@tests/environment`) to configure the provider and secret.

## Notes
- `globalThis.fetch` is mocked per test with a built `Response` object, so no real network calls are made.
- The spy helper is called after the `fetch` mock in each test. Spies are not restored in this file, so cleanup presumably relies on global Jest config, which isn't visible here.
