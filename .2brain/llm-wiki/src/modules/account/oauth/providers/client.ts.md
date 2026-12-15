---
source: src/modules/account/oauth/providers/client.ts
source_sha256: f80f60b9c803b20b020e43047a86397bb4368f79d18e8bedf49d7361b521d2b3
context_sha256: 5dd5d36effb0abd8121f10bd121482ecb391b8e8970863bb506606991fc984d5
generated_at: 2026-12-14T11:15:27.584092+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/oauth/providers/client.ts

## Purpose
Shared helpers that sit on top of `openid-client` for both OAuth adapters (GitHub and Google). It provides one hardened `fetch` used for every provider call (deadline, body cap, no redirects) and turns a provider's statically written server description into a client configuration. Endpoints are never discovered over the network, so a login has no extra request to fail or be spoofed.

## Key elements
- `providerFetch` (module-private): a `client.CustomFetch` that wraps `fetch` with three limits:
  - A deadline: `AbortSignal.timeout(OAUTH_FETCH_TIMEOUT_MS)` is combined with the library's own signal through `AbortSignal.any`.
  - `redirect: 'error'`, so a redirect fails instead of being followed.
  - The body is read through `readCappedText` with `DEFAULT_BODY_CAP_BYTES`, then returned as a fresh `Response` with the original status, statusText and headers.
- `configurationFor(name, server)`: reads the credentials for `name` with `getOAuthCredentials` and builds a `client.Configuration`. The client id falls back to `''`, and the secret is passed as a string, which makes it a `client_secret_post` body field. It installs `providerFetch` through `client.customFetch`. The result is not memoised.
- `authorizationUrlFor(configuration, { redirectUri, scope, state, codeChallenge })`: builds the consent-screen URL with `buildAuthorizationUrl` and returns it as a string. PKCE is always `S256`.
- `redeemCode(configuration, callbackUrl, expected)`: runs `authorizationCodeGrant` with `expected.state` as `expectedState` and `expected.codeVerifier` as `pkceCodeVerifier`. The library validates the whole callback URL (a single `code`, the state, `error=`, and `iss` per RFC 9207). For OpenID providers it also verifies the ID token. It returns `TokenEndpointResponse & TokenEndpointResponseHelpers` and throws if any check fails.

## Relationships
- `../config` (`src/modules/account/oauth/config.ts`): supplies `getOAuthCredentials` and `OAUTH_FETCH_TIMEOUT_MS`.
- `@infrastructure/http/read-capped-body` (`src/infrastructure/http/read-capped-body.ts`): supplies `readCappedText` and `DEFAULT_BODY_CAP_BYTES`, which enforce the response size cap.
- `./port` (`src/modules/account/oauth/providers/port.ts`): supplies the `OAuthExpectation` type (`state` and `codeVerifier`) used by `redeemCode`.
- `./github` and `./google` (`src/modules/account/oauth/providers/github.ts` and `google.ts`): the two adapters that share these helpers. Each one writes its own server metadata and passes it to `configurationFor`.
- `src/infrastructure/config/fields.ts` is a graph neighbor, but this file has no visible direct interaction with it.

## Notes
- The return type of `redeemCode` is spelled out on purpose. The library's inferred type carries an unexported brand symbol that declaration emit cannot name (TS4023).
- `configurationFor` is deliberately not cached, so a provider becomes usable as soon as its environment variables are set.
- The whole response body is buffered as text before the `Response` is rebuilt. This is how the size cap is applied.
- Design background is in `docs/modules/account-oauth.md#the-port-and-why-several-may-be-live-at-once`.
