---
source: tests/contract/config.contract.test.ts
source_sha256: f763eae550b1a46671342fee2b3f400b30926305c62db9c88f66767844cbf99a
context_sha256: 4f9d8915d8dc18ba955b49930a8168c1ec9a5d8d339c863073ae80cec2235d67
generated_at: 2026-12-14T12:49:30.417774+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/contract/config.contract.test.ts

## Purpose
Contract tests for the public `GET /config` endpoint, which is the single answer a client boots from. The file pins that the pieces owned by different modules (session config, OAuth providers, antibot config, support address, Terms version) arrive together in one response. It also pins that the response is public and briefly cacheable.

## Key elements
- **`setupTestDb()`**: called at module level to prepare the test database.
- **`describe('GET /config')`**: the only suite. Its cases are:
  - **Defaults**: with `NODE_ANTIBOT_PROVIDER` and `NODE_ANTIBOT_EMAIL_POLICY` unset, the response is 200 and needs no credential. `antibot` equals `{ provider: 'none', parameters: {}, rungs: { identityBudgets: true, emailPolicy: 'off' } }`. `session.mode` is defined and `session.lifetimeSeconds` has numeric `short`, `medium` and `long`. `oauthProviders` is an array.
  - **`supportEmail`**: reflects `NODE_SUPPORT_EMAIL`.
  - **`termsVersion`**: reflects `NODE_TERMS_VERSION`.
  - **OAuth listing**: a provider registered with `registerOAuthProvider('fake', ...)` appears in `oauthProviders`.
  - **Provider selection**: with `NODE_ANTIBOT_PROVIDER=turnstile`, `antibot.provider` is `turnstile`. `NODE_ANTIBOT_TURNSTILE_SITE_KEY` is exposed as `antibot.parameters.siteKey`.
  - **Email policy**: `NODE_ANTIBOT_EMAIL_POLICY=mx` shows up as `rungs.emailPolicy: 'mx'`, with `identityBudgets: true`.
  - **Caching**: a normal response has `cache-control: public, max-age=60`.
  - **Misconfiguration**: an unknown antibot provider name returns 500 with `cache-control: no-store`. An unknown email policy also returns 500. Neither falls back to a default.

## Relationships
- `@tests/contract` (`tests/support/contract.ts`): imported for its side effects to set up the contract-test environment.
- `tests/support/setup-test-db.ts`: provides `setupTestDb`.
- `tests/support/http.ts`: provides `api()`, the HTTP client used for `GET /config`. The graph also lists `tests/support/api.ts` as a neighbor, but the file doesn't import it directly.
- `tests/support/environment.ts`: provides `setEnvironment`, used to set the `NODE_*` variables each case depends on.
- `src/modules/account/oauth/providers/index.ts`: provides `registerOAuthProvider`, used to add a provider at test time.
- `scenarios/support/doubles/account/oauth-fake.ts`: provides `fakeOAuthProvider`, the double registered under the name `fake`.

## Notes
- Some cases rely on environment state set by earlier steps. For example, the cache-header test sets no variables. Environment reset between tests is presumably handled by `@tests/contract` or `setEnvironment`, but this file doesn't show it.
- The header comment says the `site` and `account` (Terms version) parts only appear once set. The tests cover only the support email and Terms version, via their env vars.
