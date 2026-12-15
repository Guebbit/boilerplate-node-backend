---
source: src/modules/account/oauth/providers/github.ts
source_sha256: 1de2efbf880b13899b243b6637b34d2b6c766f86940e32374fc3ef287b2a35bb
context_sha256: 9b967bd831ac2501d79fc597026616b7b05528abbab054687bcbe7e1554150d7
generated_at: 2026-12-14T11:15:35.944922+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/oauth/providers/github.ts

## Purpose
Implements the GitHub provider behind the OAuth provider port. GitHub is plain OAuth 2.0 with no ID token, so after the code exchange the identity is built from two REST calls: `/user` for the profile and `/user/emails` for the primary email. The second call is needed because a private primary email never appears on `/user`.

## Key elements
- `githubOAuthProvider` (exported, typed `OAuthProvider`): the provider object with `name: 'github'` and two methods.
  - `authorizeUrl(state, redirectUri, codeChallenge)`: builds the authorization URL with scope `read:user user:email` and a PKCE code challenge.
  - `exchangeCode(callbackUrl, expected)`: redeems the code, then calls `/user` and `/user/emails` in parallel with the access token. Both answers are zod-validated, and the result is mapped to an `OAuthIdentity`.
- `SERVER`: hard-coded GitHub endpoint metadata (authorize and token endpoints). `issuer` is only a label the library requires.
- `githubUserSchema` / `githubEmailsSchema`: zod schemas for the response shapes. `name` and `avatar_url` are nullish, so a missing one doesn't fail the login.
- `githubApiGet(path, accessToken)`: bearer-authenticated `fetch` to `https://api.github.com`.
  - It sends `Accept: application/vnd.github+json`.
  - It aborts after `OAUTH_FETCH_TIMEOUT_MS`.
  - It treats redirects as errors (`redirect: 'error'`).
  - It throws on a non-OK status.
  - It parses the body with `readCappedJson` at `DEFAULT_BODY_CAP_BYTES`.
- `identityOf(user, emails)`: picks the entry marked `primary` and returns `{ providerId: String(user.id), email, emailVerified, name, imageUrl }`. `name` falls back to `login`. It throws if no email is primary.

## Relationships
- `../config`: supplies `OAUTH_FETCH_TIMEOUT_MS` for the API call timeout.
- `@infrastructure/http/read-capped-body`: supplies `readCappedJson` and `DEFAULT_BODY_CAP_BYTES`, which bound the size of API response bodies.
- `./client`: supplies `configurationFor`, `authorizationUrlFor` and `redeemCode`, which handle the library-level URL construction and code exchange (the `openid-client` `ServerMetadata` type is used here).
- `./port`: defines the `OAuthProvider` and `OAuthIdentity` types this file implements and returns.
- `./index`: the provider registry. The provider name `github` is the registry key.
- `oauth-github.test.ts`: the unit test for this provider.

## Notes
- The provider name is stored on `OAuthAccount.provider`.
- `emailVerified` reflects only the primary address's `verified` flag. A non-primary verified address is deliberately not accepted as a substitute.
- Responses are schema-checked rather than cast. This stops a malformed `/user` answer from producing the providerId `"undefined"`, which would collide accounts onto one identity.
- The library's code exchange rejects GitHub's habit of returning HTTP 200 with an `error` body on a failed exchange.
- PKCE is used, which GitHub has supported since July 2025.
