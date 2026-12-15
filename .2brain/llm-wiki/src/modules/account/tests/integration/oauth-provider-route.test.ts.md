---
source: src/modules/account/tests/integration/oauth-provider-route.test.ts
source_sha256: 46efc54c0b7cc47bfc4b1675bc1b310188b8c11a410e1343d47a9fb4871a4967
context_sha256: 9168a43fc8480cdf22d81bf6c5037a7f4ffc9cde5565bffdacf0cfad31062364
generated_at: 2026-12-14T11:33:10.728515+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/tests/integration/oauth-provider-route.test.ts

## Purpose
Integration test for the `/account/oauth/:provider/callback` route. It uses the real Google and GitHub provider implementations and mocks only `globalThis.fetch` at the providers' own servers. It checks things the unit tests can't see. The redirect URI must be built from the `NODE_URL` base and not from the request's `Host`. The request's raw query must reach the library. A foreign, missing or repeated parameter must fail the login and not be silently dropped. It also checks how the callback interacts with the credential rate-limit budgets.

## Key elements
- `setupTestDb()` is called at module level to prepare the database.
- `beforeAll` generates an RS256 key pair, kept in `signing`.
- `beforeEach` calls `setEnvironment` with `NODE_URL` (`https://api.example/`), `NODE_FRONTEND_URL`, an `outbox` mail transport, and test Google and GitHub client ids and secrets.
- `afterEach` calls `jest.restoreAllMocks()`.
- `googleIdToken()` signs a Google ID token with `jose`. Its `aud` is the Google client id and its subject is `google-route-subject`.
- `mockProviders(idToken)` spies on `fetch` and answers by URL:
  - Google's token endpoint.
  - GitHub's access-token endpoint.
  - GitHub's `/user/emails`.
  - GitHub's `/user`.
  - Any other URL rejects with `unexpected fetch`.
- `extraQuery(provider)` adds Google's `iss` parameter (RFC 9207) to the redirect query. It adds nothing for GitHub.
- `start(provider)` calls `GET /account/oauth/:provider`. It expects a 302, then returns the `state` and the `__Host-oauth_state` and `__Host-oauth_verifier` cookies.
- `addressRemaining(response)` parses `r=` for `"credentials-address"` from the `RateLimit` header. It throws if that budget is missing.
- `addressCost(callback, cookies)` fires two probe requests and returns the difference in remaining address budget.
- `FORGED_COOKIES` is a fixed state/verifier cookie pair.
- `githubCallback(login)` fires the GitHub callback for a login that `start` began.

## Test cases
- **Both providers (`describe.each`):**
  - A successful sign-in returns a 302 with no `error=`. This holds even with a forged `Host: evil.example` and `X-Forwarded-Proto: http`. The token request's `redirect_uri` equals `${API_BASE}account/oauth/<provider>/callback`, and the `code` is passed through.
  - A repeated `code` gives a 302 to `error=provider_error`, and no provider request is made.
- **Google issuer check (RFC 9207):** an `iss` naming another issuer, or no `iss`, gives `error=provider_error` and no fetch.
- **Credential budgets:**
  - A forged cookie pair with `?error=access_denied` costs 1 unit of address budget.
  - A garbage code that reaches the exchange (fetch mocked to a 400 `invalid_grant`) costs 1 unit, for both providers.
  - A successful callback costs 0.

## Relationships
- `@tests/http` provides `api()`, the HTTP client used for every request.
- `@tests/setup-test-db` provides `setupTestDb`.
- `@tests/environment` provides `setEnvironment`.
- `@tests/cookies` provides `cookieHeader`, which extracts the named cookies from the start-of-login response.
- `tests/support/api.ts` is a listed graph neighbor, but the file imports `api` from `@tests/http`, so the dependency is probably indirect.

## Notes
- `mockProviders` is also used by the GitHub cases, and those cases still pass it a Google ID token. The GitHub flow doesn't use it.
- The rate limiter writes `r=` before the handler runs, and refunds land after the response. `addressCost` therefore uses two probes: the second probe's value shows the first one's outcome.
- The forged-cookie budget tests work because the state and verifier checks only compare the cookie to the query.
