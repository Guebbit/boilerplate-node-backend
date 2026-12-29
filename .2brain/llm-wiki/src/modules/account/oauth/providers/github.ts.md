---
source: src/modules/account/oauth/providers/github.ts
source_sha256: 5134ffdf31df2ea45b9702073f4fa2f61fe8ebdd67a15185a47e1d8176beeb61
context_sha256: 9b967bd831ac2501d79fc597026616b7b05528abbab054687bcbe7e1554150d7
generated_at: 2026-12-29T06:19:32.943595+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/oauth/providers/github.ts

## Purpose
Implements the GitHub provider behind the OAuth port. GitHub is plain OAuth 2.0 with no ID token, so after the code exchange the identity is assembled from two REST calls: `/user` for the profile and `/user/emails` for the primary email. The second call is needed because a private primary email never appears on `/user`.

## Key elements
- `githubOAuthProvider` (export): the `OAuthProvider` implementation, named `'github'`. That name is stored on `OAuthAccount.provider`.
  - `authorizeUrl(state, redirectUri, codeChallenge)`: builds the authorization URL with scope `read:user user:email` and a PKCE challenge.
  - `exchangeCode(callbackUrl, expected)`: redeems the code, then calls `/user` and `/user/emails` in parallel. It validates both responses with zod and returns an `OAuthIdentity`.
- `SERVER`: hard-coded `ServerMetadata` (issuer, authorization and token endpoints). It sets `authorization_response_iss_parameter_supported: true`, so the library requires and exactly compares `iss` on the callback (RFC 9207). There is no discovery.
- `githubUserSchema`: zod schema for `/user`. `id` and `login` are required. `name` and `avatar_url` are nullish.
- `githubEmailsSchema`: zod schema for the `/user/emails` array (`email`, `primary`, `verified`).
- `githubApiGet(path, accessToken)`: bearer-authenticated `fetch` to `https://api.github.com`.
  - Sends `Accept: application/vnd.github+json`.
  - Times out after `OAUTH_FETCH_TIMEOUT_MS`.
  - Uses `redirect: 'error'`.
  - Throws on a non-OK status.
  - Reads the body through `readCappedJson` with `DEFAULT_BODY_CAP_BYTES`.
- `identityOf(user, emails)`: picks the entry marked `primary` and maps it to an `OAuthIdentity`.
  - `providerId` is `String(user.id)`.
  - `email` and `emailVerified` come from the primary entry.
  - `name` is `user.name ?? user.login`.
  - `imageUrl` is `user.avatar_url ?? undefined`.
  - Throws if no email is primary.

## Relationships
- `./client`: supplies `configurationFor`, `authorizationUrlFor` and `redeemCode`, which wrap `openid-client` and perform the actual code exchange.
- `./port`: defines the `OAuthProvider` and `OAuthIdentity` types this file implements and returns.
- `../config`: provides `OAUTH_FETCH_TIMEOUT_MS`.
- `@infrastructure/http/read-capped-body`: provides `readCappedJson` and `DEFAULT_BODY_CAP_BYTES`, which limit API response sizes.
- `./index`: the provider registry, which keys providers by name.
- `tests/unit/oauth-github.test.ts`: unit tests for this provider.

## Notes
- Validation is by zod `parse`, not casting. A malformed `/user` answer therefore fails with a `ZodError`, where an unchecked read would have produced `providerId` `"undefined"` and collided accounts.
- Only the `primary` email is used, whether or not it is verified. `emailVerified` carries the verification flag, and a non-primary verified address is deliberately not treated as equivalent (see the port's `emailVerified` doc).
- GitHub can answer a failed token exchange with HTTP 200 and an `error` body. The library's exchange refuses that.
- PKCE is used. The code comments say GitHub has supported it since July 2025.
- Redirects from the GitHub API are treated as errors rather than followed.
