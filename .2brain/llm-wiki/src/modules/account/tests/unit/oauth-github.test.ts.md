---
source: src/modules/account/tests/unit/oauth-github.test.ts
source_sha256: 4376a5f8e4e92e2880fe13df9b96f7d591fd941627e1bd3ab013af0657c19860
context_sha256: 778655303025412f374282ee03a8937b5c0d0b853922951e81ead0615779b979
generated_at: 2026-12-14T11:40:33.466357+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/tests/unit/oauth-github.test.ts

## Purpose
Jest unit tests for the GitHub OAuth provider (`src/modules/account/oauth/providers/github.ts`). They cover the authorize URL and the three-call code exchange (token, user profile, emails). `fetch` is mocked once per call, in the order the provider makes the calls.

## Key elements
- **Test constants and helpers**
  - `CLIENT_ID` and `REDIRECT_URI` are the values the cases assert against.
  - `CALLBACK` is the callback URL carrying `code=a-code&state=the-state`.
  - `EXPECTED` is `{ state, codeVerifier }`.
  - `TOKEN` is a successful token-endpoint body.
  - `jsonResponse(body, ok)` builds a real `Response` with status 200, or 400 when `ok` is false. It is a real `Response` because the provider reads the body through a byte-capped stream.
  - `exchange()` runs `githubOAuthProvider.exchangeCode(CALLBACK, EXPECTED)`.
- **Setup and teardown**
  - `beforeEach` sets the GitHub client id and secret through `setEnvironment`.
  - `afterEach` calls `jest.restoreAllMocks()`.
- **`github provider configuration`**: `isOAuthProviderConfigured('github')` is true with both env vars set, and false when the client id is missing.
- **Authorize URL tests**: assert the consent-screen URL, `client_id`, `redirect_uri`, `state`, a `scope` containing `user:email`, `code_challenge`, and `code_challenge_method=S256`.
- **Code exchange tests**
  - Success case: the identity is built from the profile and the primary email, giving `providerId` `'42'`, `emailVerified`, `name` and `imageUrl`.
  - Token request: the first call goes to `https://github.com/login/oauth/access_token` with an `accept: application/json` header. The form body carries `code`, `code_verifier`, `redirect_uri`, `client_id` and `client_secret`.
  - A forged `state` is rejected before any `fetch` call.
  - `name` falls back to `login` when the profile name is null.
  - An unverified primary email is surfaced as `emailVerified: false`.
  - It rejects when no email is marked primary, or when `primary` is not a boolean.
  - Every one of the three calls is made with `redirect: 'error'`.
  - A response over the byte cap (1,048,577 bytes) is refused. The "longer than" message is on the error's `cause`.
  - It rejects on a token `error` body and on a non-2xx profile response.
  - A profile with no `id` is rejected, and the error message names the `id` path.
  - A hung GitHub aborts and rejects. Fake timers plus a `fetch` stub that settles only when the request's own `AbortSignal` fires prove the signal reaches the request.

## Relationships
- `src/modules/account/oauth/providers/github.ts`: the subject under test, through its `githubOAuthProvider` export (`authorizeUrl` and `exchangeCode`).
- `src/modules/account/oauth/config.ts`: `isOAuthProviderConfigured` is checked against the env vars the tests set.
- `tests/support/environment.ts`: `setEnvironment` (imported as `@tests/environment`) sets and unsets the `NODE_OAUTH_GITHUB_*` variables.

## Notes
- Mock order matters. The cases queue `fetch` results in the order token, user, emails.
- `/user` and `/user/emails` fire together via `Promise.all`. The profile-failure case therefore still queues an emails response.
- Cases that fail before the emails step queue fewer mocks. The token-error and oversized-body cases queue only one.
- The timeout test uses `jest.useFakeTimers()` and restores real timers at the end of the test body. If an assertion fails before then, real timers are not restored.
