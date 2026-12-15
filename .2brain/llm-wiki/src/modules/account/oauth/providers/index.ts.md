---
source: src/modules/account/oauth/providers/index.ts
source_sha256: cb99d74ebebfc6c596e6e84460a7aa5010f31cf2c3f132476c15a9fed8fa127e
context_sha256: 160ec193a7e09655cb2f8204fe8c3cd3072991ee0cc079233588e07c005ec45a
generated_at: 2026-12-14T11:15:47.517448+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/oauth/providers/index.ts

## Purpose
The OAuth provider registry. Unlike a module with a single active provider, several OAuth providers can be enabled at once. This file therefore reports which providers are configured right now, instead of memoising one winner. Each registry entry is a factory closure that is re-checked on every call. A provider becomes available as soon as its env vars are set, with no restart and no stale cached value.

## Key elements
- `OAuthProviderFactory` (internal type): `() => OAuthProvider | undefined`. It returns the provider when configured and `undefined` otherwise.
- `registry`: built with `createProviderRegistry`. It is seeded with the production providers `google` and `github`. Each factory returns its provider only if `isOAuthProviderConfigured(name)` is true.
- `registerOAuthProvider(name, factory)`: adds a provider, or overrides one in tests, without editing this file.
- `enabledProviders()`: returns the names of registered providers whose factory currently yields a provider. The `oauthProviders` field of `GET /config` reports this list. A deployment with no keys set gets an empty list.
- `resolveOAuthProvider(name)`: returns the provider for `name` only if it is enabled, and `undefined` otherwise.

## Relationships
- `@infrastructure/runtime/provider-registry` (`src/infrastructure/runtime/provider-registry.ts`) supplies `createProviderRegistry`, which provides `register`, `names` and `resolve`.
- `../config` supplies `isOAuthProviderConfigured`, which decides whether each factory yields a provider.
- `./google` and `./github` supply `googleOAuthProvider` and `githubOAuthProvider`.
- `./port` defines the `OAuthProvider` type.
- The controllers `get-oauth-start`, `get-oauth-callback` and `post-oauth-link-start` look up providers by name through this module.
- `src/modules/account/services/public-config.ts` uses it to report the enabled providers.
- `scenarios/support/doubles/account/development.ts` registers the `fake` test double through `registerOAuthProvider`.
- The contract and integration tests in the account module (login paths, OAuth, auth races, login restore, session modes) exercise it, in some cases by overriding registrations.

## Notes
- `fake` is deliberately not seeded here, because it is a test double that lives outside `src/`. The development doubles register it.
- An unconfigured provider behaves as if its route did not exist. The controller returns a 404, so the failure is loud rather than silently wrong.
- Because registry entries are factories, never cache the result of `resolveOAuthProvider` or `enabledProviders` across requests.
