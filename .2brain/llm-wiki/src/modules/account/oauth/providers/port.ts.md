---
source: src/modules/account/oauth/providers/port.ts
source_sha256: 0b039b71706668f0bd297046ca66edc9e5b63ab6b1a9c5b3a4d9ba55ebd9d5bb
context_sha256: ea6072ed1349b605c7f796338652c011f43a64c3892788ad47a8544cd4be84f8
generated_at: 2026-12-29T06:19:53.425331+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/oauth/providers/port.ts

## Purpose
Defines the OAuth provider port: the interface a real identity provider (such as Google or GitHub) implements to plug into the account module. Unlike a single-provider port, several implementations can be enabled at once. Selection therefore happens in the registry in `./index`, not through a single `NODE_*_PROVIDER` switch. The file contains only types, with no runtime code.

## Key elements
- **`OAuthIdentity`**: the result of a successful token exchange.
  - `providerId`: the provider's stable `sub`. It is the identity key stored by `account/services/oauth.ts`, never `email`.
  - `email`: the provider's claimed address.
  - `emailVerified`: the provider's own claim that the email is verified. The account service refuses to link an unverified email to an existing password account.
  - `name?` and `imageUrl?`: optional display name and avatar URL.
- **`OAuthExpectation`**: what the login attempt kept at the start, for the callback to be checked against.
  - `state`: the CSRF state minted for this attempt.
  - `codeVerifier`: the PKCE secret behind the challenge sent in `authorizeUrl`.
- **`OAuthProvider`**: the contract each provider implements.
  - `name`: persisted on `OAuthAccount.provider` and returned by `enabledProviders()`.
  - `authorizeUrl(state, redirectUri, codeChallenge)`: returns the consent URL. `codeChallenge` is sent as `code_challenge` with `code_challenge_method=S256` (RFC 7636). `redirectUri` is always server-derived (`../config.ts`), never taken from the request.
  - `exchangeCode(callbackUrl, expected)`: returns a `Promise<OAuthIdentity>`. It throws if `state` differs, if the response is malformed (a repeated or foreign parameter, or a foreign `iss`), if the exchange fails, or if the provider's answer can't be parsed.

## Relationships
- `src/modules/account/services/oauth.ts` consumes `OAuthIdentity`. It keys on `providerId` and applies the `emailVerified` check before linking.
- `src/modules/account/tests/integration/oauth-link.test.ts` is a related integration test for the linking flow.
- `../state.ts` mints the `state` and the PKCE challenge (`codeChallengeOf`). `../config.ts` supplies the redirect URI. Both are referenced in doc comments.

## Notes
- `callbackUrl` in `exchangeCode` must carry the real query string the provider's redirect arrived with (`code`, `state`, and `iss` when sent). It must not be a rebuilt one, because the underlying library validates the whole response. The redirect URI it uses is this URL without the query.
- The callback URL is on the `NODE_URL` base.
