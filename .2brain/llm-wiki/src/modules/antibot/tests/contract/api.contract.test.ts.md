---
source: src/modules/antibot/tests/contract/api.contract.test.ts
source_sha256: 36e600f95e06d36da4132a36b3a1f80d0c0d3b9897c25743a0b1954802ca722a
context_sha256: 806482ef177418cb7f07f362a8fae9e165511388c97e3d1465b45d518afa9f1e
generated_at: 2026-12-14T11:44:09.743117+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/antibot/tests/contract/api.contract.test.ts

## Purpose
Contract tests for the `/antibot` HTTP API (`GET /antibot/challenge`). It also proves end to end that a selected anti-bot provider gates a guarded route (`POST /account/signup`). The file explains that this second half lives here, not in `account`'s suite, because `antibot` knows both sides of the handshake: what the client is told to render and what counts as a token. It does this without importing the routes it guards. `GET /config` has its own contract test in `tests/contract/config.contract.test.ts`.

## Key elements
- **`describe('GET /antibot/challenge')`** covers three cases, each set by `NODE_ANTIBOT_PROVIDER`:
  - `altcha` (with `NODE_ANTIBOT_ALTCHA_SECRET` set) returns 200.
  - Unset, which is the default, returns 404.
  - `turnstile`, a vendor-hosted provider that issues its own challenges, returns 404.
- **`describe('the gate it guards, end to end…')`** exercises `POST /account/signup`, the route guarded by `humanChallengeGate`:
  - With the provider unset (`none`), signup with a valid payload returns 201.
  - With `turnstile` selected and no token sent, signup returns 403.
- **`SIGNUP_PAYLOAD`** is a constant signup body: email, username, `PLAIN_PASSWORD` for both password fields, and `termsAccepted: true`.

## Relationships
- `@tests/contract` is imported for its side effects, which set up the contract-test environment.
- `setupTestDb()` from `tests/support/setup-test-db.ts` is called at module level to provision the test database.
- `api()` from `tests/support/http.ts` supplies the HTTP client for `get` and `post` calls.
- `setEnvironment()` from `tests/support/environment.ts` switches `NODE_ANTIBOT_PROVIDER` and `NODE_ANTIBOT_ALTCHA_SECRET` per test.
- `PLAIN_PASSWORD` from `src/modules/users/tests/factories.ts` fills the signup payload.
- `tests/support/api.ts` is a graph neighbor, but this file doesn't import it directly.

## Notes
- The tests only assert status codes: 200, 404, 201 and 403. The altcha test doesn't check the challenge body.
- A stray doc comment above the first test says the environment is "saved so the self-hosted provider's secret does not leak into other suites". No save or restore code is in this file, so that behavior presumably lives in `setEnvironment` or the contract setup.
- Each test sets its own provider and nothing resets it locally, so isolation depends on the support helpers.
