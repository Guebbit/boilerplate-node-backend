---
source: tests/unit/scenarios/oauth-providers.test.ts
source_sha256: 4148816e1437aaf4b694d3e41572067754342c6fde286b311af1eb632ca26d5f
context_sha256: 5d0b540f54a8b4fad881f7d72def39b02d3e93dfd5b66d3a0e6209e7e9e6f093
generated_at: 2026-12-19T06:36:43.365129+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scenarios/oauth-providers.test.ts

## Purpose
Unit tests for which OAuth providers are available through the registry (`enabledProviders` / `resolveOAuthProvider`), and for the behavior of the `fake` development double. Google and GitHub token-exchange parsing is tested in separate files. This file covers only which providers show up and how the fake behaves.

## Key elements
- `OAUTH_ENV_KEYS`: the four Google and GitHub client id and secret env vars. They are passed to `withoutEnvironmentInThisFile` so each test starts without them.
- `callbackWith(code)`: builds the callback URL (`https://api.test/callback?code=…&state=the-state`) that a provider's `exchangeCode` receives.
- `describe('the OAuth provider registry')`:
  - With no credentials and nothing registered, nothing is enabled and `google`, `github` and `fake` all resolve to `undefined`.
  - Google is listed only once both its client id and secret are set.
  - GitHub is listed independently of Google.
  - `fake` is listed once something registers it, with no credentials needed.
  - An unknown name such as `facebook` resolves to `undefined` and does not throw.
  - `afterEach` re-registers `fake` with a factory that returns `undefined`.
- `describe('fakeOAuthProvider')`:
  - `authorizeUrl` returns the callback URL directly, with `code=${FAKE_OAUTH_CODE}.<challenge>` and the `state`.
  - A real round trip (`generateCodeVerifier` → `codeChallengeOf` → `authorizeUrl` → `exchangeCode`) yields an identity with `emailVerified: true` and a non-empty `providerId` and `email`.
  - `exchangeCode` rejects an unrecognised code (`/unrecognised code/`).
  - `exchangeCode` rejects a verifier that doesn't match the challenge (`/PKCE verifier/`).

## Relationships
- `src/modules/account/oauth/providers/index.ts`: provides `enabledProviders`, `resolveOAuthProvider` and `registerOAuthProvider`, which are the registry under test.
- `scenarios/support/doubles/account/oauth-fake.ts`: provides `fakeOAuthProvider` and `FAKE_OAUTH_CODE`, the fake under test.
- `src/modules/account/oauth/state.ts`: provides `generateCodeVerifier` and `codeChallengeOf`, used to build valid and mismatched PKCE pairs.
- `tests/support/environment.ts`: provides `setEnvironment` and `withoutEnvironmentInThisFile` for controlling the credential env vars.

## Notes
- The registry is module-level and has no unregister. The `afterEach` therefore registers a factory that returns `undefined`, which `enabledProviders` skips, to remove `fake` between tests.
- Production never registers `fake`. Only the development doubles (`scenarios/support/development-doubles.ts`) do, and the test imitates that by calling `registerOAuthProvider('fake', ...)` itself.
- The fake's authorize URL embeds the PKCE challenge in the code. That is how `exchangeCode` can check the verifier without any network call.
