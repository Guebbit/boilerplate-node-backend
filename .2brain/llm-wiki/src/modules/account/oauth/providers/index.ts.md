---
source: src/modules/account/oauth/providers/index.ts
source_sha256: 14c887cecbc41ff4e4d842901bcce9c2567b9b1d803a584aebac0b474cb70d27
context_sha256: 903158b243750bd7675995d76dd40f90904ce6605c5dcb7cfded714477a8a899
generated_at: 2026-12-29T06:19:40.201697+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/oauth/providers/index.ts

## Purpose
The OAuth provider registry. Several providers can be enabled at once, so it reports which are configured right now instead of memoising a single active one. Each registry entry is a factory that is re-checked on every call. A provider therefore becomes available as soon as its env vars are set, with no stale import-time value.

## Key elements
- `registry`: a `createProviderRegistry<OAuthProviderFactory>` seeded with `google` and `github`. Each factory returns the provider only if `isOAuthProviderConfigured(name)` is true, and `undefined` otherwise.
- `OAuthProviderFactory` (internal type): `() => OAuthProvider | undefined`.
- `registerOAuthProvider(name, factory)`: adds or overrides an implementation without editing this file. Tests and development doubles use it.
- `enabledProviders()`: returns the registered names whose factory currently yields a provider. The comment says this feeds `oauthProviders` on `GET /config`, and that a deployment with no keys set lists none.
- `resolveOAuthProvider(name)`: returns the enabled `OAuthProvider` for a name, or `undefined` if the name is unknown or not configured.

## Relationships
- `@infrastructure/runtime/provider-registry` (`src/infrastructure/runtime/provider-registry.ts`): supplies `createProviderRegistry`, which provides `register`, `names` and `resolve`.
- `../config` (`src/modules/account/oauth/config.ts`): supplies `isOAuthProviderConfigured`, which gates each factory.
- `./google` and `./github`: supply `googleOAuthProvider` and `githubOAuthProvider`, the built-in implementations.
- `./port`: defines the `OAuthProvider` type.
- Controllers (`get-oauth-start`, `get-oauth-callback`, `post-oauth-link-start`) and `services/public-config.ts` are listed as graph neighbors of this file. The file's comments indicate that `resolveOAuthProvider` backs the controllers' 404 for unknown or unconfigured providers, and that `enabledProviders` feeds the config response.
- The contract and integration tests listed as neighbors exercise this registry.

## Notes
- The `fake` provider is not registered here. It is a test double outside `src/`, registered by `scenarios/support/development-doubles.ts`.
- An unconfigured provider behaves as if its route did not exist. This fails loudly (a 404 from the controller) and never silently.
- `resolveOAuthProvider` checks `typeof factory === 'function'` rather than using `?.()`. The visitor supplies the name, and the code comment says this is the check CodeQL recognises.
- Because configuration is checked on every call, `enabledProviders()` and `resolveOAuthProvider()` can return different results between calls if the env changes.
