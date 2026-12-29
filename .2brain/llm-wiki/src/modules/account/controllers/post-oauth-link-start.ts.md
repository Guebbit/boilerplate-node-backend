---
source: src/modules/account/controllers/post-oauth-link-start.ts
source_sha256: 65802861265a5bff4c5099df43af12e0b892bbbe4b5d8c4ef31ca948b6ad779c
context_sha256: f0465efcc4980b5bb52728ae61da385461c36541b626819f865e94378353b3fd
generated_at: 2026-12-29T06:17:21.130385+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/controllers/post-oauth-link-start.ts

## Purpose
Controller for `POST /account/oauth/links/{provider}`, the signed-in half of connecting a sign-in provider to an existing account. Unlike the `GET /account/oauth/:provider` login start, it answers JSON. The signed-in client navigates the browser to the returned `authorizeUrl` itself. The cookies set here (state, PKCE verifier, and an `oauth-link` token naming this account) are what the callback trusts when the browser returns from the provider.

## Key elements
- `postOAuthLinkStart(request, response)`: the exported handler. It returns a Promise.
  - Resolves the provider from `request.params.provider`, lowercased, via `resolveOAuthProvider`. If the provider is unknown, it responds 404 with `t('account.oauth.unknown-provider')`.
  - Calls `accountService.startOAuthLink(request.authContext!.id)` to get a link token.
  - Generates the OAuth state for `provider.name`, and generates a PKCE code verifier.
  - Sets the state, verifier and link cookies. It also sets a continue cookie when `?continue=` passes `isSameOriginPath`, and a locale cookie when `?locale=` passes `isLocaleTag`.
  - Responds via `successResponse` with `{ authorizeUrl }`. The URL comes from `provider.authorizeUrl(state, oauthRedirectUri(provider.name), codeChallengeOf(verifier))`.
  - Errors are handled by `.catch(catchAs(response, 'postOAuthLinkStart'))`.

## Relationships
- `../oauth/providers`: `resolveOAuthProvider` supplies the provider object, including its `name` and `authorizeUrl` builder.
- `../oauth/state`: supplies state and verifier generation, the PKCE challenge, the cookie creators (state, verifier, link, continue, locale), and the `isSameOriginPath` and `isLocaleTag` validators.
- `../oauth/config`: `oauthRedirectUri` builds the redirect URI for the provider.
- `../services`: `accountService.startOAuthLink` issues the link token for the authenticated account.
- `@infrastructure/http/response`: `rejectResponse` and `successResponse` write the replies.
- `@infrastructure/http/controller`: `catchAs` is the shared error handler.
- `@infrastructure/i18n`: `t` translates the unknown-provider message.
- `src/modules/account/routes.ts`: mounts this handler, along with the fresh-session guard that the handler relies on.

## Notes
- The handler assumes `request.authContext` is already populated and reads it with a non-null assertion (`!`). The route must mount the guard, because the controller does not check authentication itself.
- The `continue` and `locale` query values are only stored when they pass the validators, so unvalidated values are never written to cookies.
- The unknown-provider branch returns `Promise.resolve()` so the handler returns a Promise on every path.
