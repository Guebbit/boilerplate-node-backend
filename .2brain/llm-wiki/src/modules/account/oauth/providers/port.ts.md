---
source: src/modules/account/oauth/providers/port.ts
source_sha256: 0b039b71706668f0bd297046ca66edc9e5b63ab6b1a9c5b3a4d9ba55ebd9d5bb
context_sha256: add828f625a4fdb0ac06ce2a7c2dc4880547a9d1d7e1a3a7e06ac974f616592f
generated_at: 2026-12-14T11:16:00.165276+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/oauth/providers/port.ts

## Purpose
Defines the OAuth provider port: the interface a real identity provider (such as Google or GitHub) implements to plug into the account module. Several providers can be enabled at once, so selection happens in the `./index` registry rather than through a single `NODE_*_PROVIDER` switch. The file contains only types, with no runtime code.

## Key elements
- **`OAuthIdentity`**: the result of a successful token exchange.
  - `providerId` is the provider's stable `sub`. It is the identity key that `src/modules/account/services/oauth.ts` stores, not `email`.
  - `email` is the address the provider claims for the identity.
  - `emailVerified` is the provider's own claim that the email is verified.
  - `name?` and `imageUrl?` are optional profile fields.
- **`OAuthExpectation`**: what the login attempt kept and the callback must match.
  - `state` is the CSRF value minted for the attempt.
  - `codeVerifier` is the PKCE secret behind the challenge sent in `authorizeUrl`.
- **`OAuthProvider`**: one provider.
  - `name` is persisted on `OAuthAccount.provider` and returned by `enabledProviders()`.
  - `authorizeUrl(state, redirectUri, codeChallenge)` returns the consent URL. It sends `code_challenge` with `code_challenge_method=S256` (RFC 7636).
  - `exchangeCode(callbackUrl, expected)` exchanges the authorization code for an `OAuthIdentity`.

## Relationships
- `github.ts` and `google.ts` are the provider implementations the port describes. `client.ts` sits alongside them in the same directory.
- `index.ts` holds the registry that selects among the enabled providers, as the module doc says.
- `src/modules/account/services/oauth.ts` consumes `OAuthIdentity`. It keys accounts on `providerId` and refuses to link an unverified email to an existing password account.
- `scenarios/support/doubles/account/oauth-fake.ts` is a test double, and `oauth-link.test.ts` is an integration test. Both sit on the consumer side of this port.

## Notes
- `redirectUri` is always server-derived and never taken from the request. The doc comment points to a `config.ts` in the parent directory for this.
- The `state` value is minted by a `state.ts` in the parent directory, which also provides `codeChallengeOf` for the PKCE challenge.
- `callbackUrl` in `exchangeCode` must carry the real query string the provider's redirect arrived with (`code`, `state`, and `iss` when sent). It must not be a rebuilt one, because the library validates the whole response and derives its redirect URI by dropping the query.
- `exchangeCode` throws on any of these:
  - a `state` mismatch;
  - a malformed response, such as a repeated or foreign parameter or a foreign `iss`;
  - a failed exchange;
  - an unparseable provider answer.
