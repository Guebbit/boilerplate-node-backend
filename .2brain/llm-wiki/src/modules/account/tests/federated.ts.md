---
source: src/modules/account/tests/federated.ts
source_sha256: 84bfc0205a96099e745011cf008713ca6d5f69f75ef9c9e4d56d49dd6ca50757
context_sha256: 6f191a5ac82c2aa59e319d977562d7906d396178bd7621a1e5216e9229c4bf1e
generated_at: 2026-12-29T06:26:37.575892+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/tests/federated.ts

## Purpose
Test helper that runs a complete federated (Google or GitHub) sign-in against stubbed provider servers, for a suite that checks which account a provider identity ends up in. Nothing leaves the process: `fetch` is replaced with a spy that answers the token and profile calls both providers make.

## Key elements
- `STUB_GOOGLE_ID` (`'stub-google-subject'`): the `providerId` the stubbed Google server vouches for. It is the `sub` of the ID token.
- `STUB_GITHUB_ID` (`'4242'`): the `providerId` the stubbed GitHub server vouches for. It is returned as the numeric `id` from `/user`.
- `OAUTH_ENVIRONMENT`: the environment values (`NODE_URL`, `NODE_FRONTEND_URL`, and the Google and GitHub client ids and secrets) that `setEnvironment` needs for both providers to be offered.
- `federatedSignIn(provider, email)`: the main export.
  - It stubs the providers, then GETs `/account/oauth/{provider}` and reads `state` from the redirect's `location`.
  - It then GETs the `/callback` URL with `code=a-code`, that `state`, and the provider's `iss`. The request carries the `__Host-oauth_state` and `__Host-oauth_verifier` cookies from the first response.
  - It returns the callback's `location` header, which is where the browser would be sent.
- `googleIdToken` (internal): signs an RS256 Google ID token with a throwaway key. It sets `iss`, `aud`, `sub`, `email` and `email_verified: true`, and it expires in 1 hour.
- `mockProviders` (internal): `jest.spyOn(globalThis, 'fetch')` that stubs these endpoints:
  - Google token endpoint, returning the ID token.
  - GitHub access-token endpoint.
  - GitHub `/user/emails`, returning one primary, verified `email`.
  - GitHub `/user`, returning id `4242`, login `new` and name `New`.
  - Any other URL rejects with `unexpected fetch: <url>`.

## Relationships
- It uses `api()` from `tests/support/http.ts` (imported as `@tests/http`) to make the requests.
- It uses `cookieHeader` from `tests/support/cookies.ts` (imported as `@tests/cookies`) to carry the OAuth state and verifier cookies into the callback.
- `email-change-freeze.test.ts` and `undo-reclaims-the-account.test.ts`, both in `tests/integration/`, are its neighbors in the dependency graph, so they presumably call these exports.
- `tests/support/api.ts` is also a graph neighbor. This file does not import it directly.

## Notes
- The stubs always vouch for the single `email` passed in. Both providers report it as verified, and GitHub's is also primary.
- `federatedSignIn` installs a new `fetch` spy on every call. Restoring mocks between tests is left to the caller's Jest config or setup.
- The `iss` query parameter on the callback is `https://accounts.google.com` for Google and `https://github.com/login/oauth` for GitHub.
- If `state` is missing from the redirect, it falls back to an empty string.
