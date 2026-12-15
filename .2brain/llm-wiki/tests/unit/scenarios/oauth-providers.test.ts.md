---
source: tests/unit/scenarios/oauth-providers.test.ts
source_sha256: aca6a56799c2791411c3702aad24ff6e2707c18110b9719fcf77f629a3267854
context_sha256: 5d0b540f54a8b4fad881f7d72def39b02d3e93dfd5b66d3a0e6209e7e9e6f093
generated_at: 2026-12-14T14:03:25.749177+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scenarios/oauth-providers.test.ts

## Purpose
Unit tests for which OAuth providers appear in the provider registry, plus the behavior of the `fake` development double. Google and GitHub token-exchange parsing is covered in their own test files; this file only covers "which providers show up at all" and the fake provider's authorize/exchange round trip.

## Key elements
- **`OAUTH_ENV_KEYS`**: the four env vars (`NODE_OAUTH_GOOGLE_CLIENT_ID/SECRET`, `NODE_OAUTH_GITHUB_CLIENT_ID/SECRET`) that a provider's "configured" check reads. They are cleared for the file and restored after each test.
- **`callbackWith(code)`**: helper that builds the callback URL (`https://api.test/callback?code=...&state=the-state`) the controller would pass to a provider.
- **`describe('the OAuth provider registry')`**:
  - With no credentials and nothing registered, `enabledProviders()` is empty and `resolveOAuthProvider` returns `undefined` for `google`, `github` and `fake`.
  - `google` is listed only when both its client id and its secret are set.
  - `github` is listed independently of `google`.
  - `fake` is listed only after `registerOAuthProvider('fake', () => fakeOAuthProvider)`, and needs no credentials.
  - An unrecognised name such as `facebook` resolves to `undefined` and does not throw.
- **`describe('fakeOAuthProvider')`**:
  - `authorizeUrl` returns the callback URL directly, with `code=<FAKE_OAUTH_CODE>.<challenge>` and the `state`.
  - A real round trip (verifier, then challenge, then authorize URL, then `exchangeCode`) yields an identity with `emailVerified: true` and a truthy `providerId` and `email`.
  - `exchangeCode` rejects any other code (`/unrecognised code/`).
  - `exchangeCode` rejects a verifier that doesn't hash to the challenge (`/PKCE verifier/`).

## Relationships
- **`@modules/account/oauth/providers`**: the code under test. The file uses `enabledProviders`, `resolveOAuthProvider` and `registerOAuthProvider`.
- **`@scenarios/support/doubles/account/oauth-fake`**: supplies `fakeOAuthProvider` and `FAKE_OAUTH_CODE`. The tests register this double into the registry by hand.
- **`@modules/account/oauth/state`**: supplies `generateCodeVerifier` and `codeChallengeOf`, used to build real PKCE pairs for the fake provider tests.
- **`@tests/environment`**: supplies `setEnvironment` and `withoutEnvironmentInThisFile`, which control the provider env vars.

## Notes
- Production never registers `fake`. Only the development doubles (`scenarios/support/development-doubles.ts`) do, and the "lists fake" test reproduces that call directly.
- The registry tests rely on `withoutEnvironmentInThisFile` for a clean env. The "lists nothing" test also assumes nothing else has registered `fake`, and the file does not show any explicit registry reset.
