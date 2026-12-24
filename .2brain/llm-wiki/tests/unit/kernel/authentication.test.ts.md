---
source: tests/unit/kernel/authentication.test.ts
source_sha256: 618c1bc38c88df3cd72f013bb1e4739f5b67a606cd00a6c2a1e699c3b9e8d23d
context_sha256: 46bc89c983fd07a0c64134a467531fd064cffcf759d7113e19dbeffb1cc3d259
generated_at: 2026-12-24T04:37:00.147026+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/kernel/authentication.test.ts

## Purpose
Unit tests for `src/kernel/authentication.ts` covering the paths that a sibling test file can't reach. That file (`tests/unit/kernel/authorizations.test.ts`) registers a resolver at module load. This file is separate so the resolver stays unset, which exercises the "no `account` module in this build" branch. Jest gives each test file its own module registry, so importing the kernel here without registering anything is enough to get that state.

## Key elements
- **No-resolver `describe`**: With nothing registered, `resolveBearer`, `resolveCookie` and `watchCookie` all resolve to `{ miss: 'malformed' }`. They don't throw. `cookieAuthenticatesRequests()` returns `false`.
- **`freshKernel()`**: Loads a new copy of `@kernel/authentication` through `jest.isolateModulesAsync`. Each case then starts with no resolver or credential resolver installed. It throws if the isolated import fails to load.
- **`makeResolver()`**: Builds a stub `AuthResolver`. Every lookup answers `malformed`, `cookieAuthenticates` returns `false`, and `clearDeadCookie` does nothing. Only the stub's identity matters to the registration rule.
- **"a second sign-in module"**: `registerAuthResolver` with a different resolver throws `'two sign-in modules installed'`. Registering the same resolver again is a no-op. `registerCredentialResolver` throws the same error for a second registration of the same kind (`api_key`).
- **"credential resolvers of different kinds"**: `api_key` and `personal_token` resolvers can coexist. `resolveCredential(kind, token)` routes to the resolver for that kind and returns its miss (`revoked` or `expired` in the tests). An unregistered kind resolves to `{ miss: 'malformed' }`.
- **"the bearer prefix table"**: `bearerCredentialKindOf` maps `sk_…` to `api_key` and `pat_…` to `personal_token`. It returns `undefined` for `ses_…` and for JWT-looking tokens (`eyJ…`).

## Relationships
- Tests `src/kernel/authentication.ts` through the `@kernel/authentication` alias. It imports `resolveBearer`, `resolveCookie`, `watchCookie`, `cookieAuthenticatesRequests`, `bearerCredentialKindOf` and the `AuthResolver` type. Inside `freshKernel()` it also uses `registerAuthResolver`, `registerCredentialResolver` and `resolveCredential`.

## Notes
- The first `describe` depends on the module-level state of this file's own registry. Nothing in the top-level import path registers a resolver, and the later cases use isolated module copies so they can't affect it.
- A comment says `getAuth` calls `cookieAuthenticatesRequests()` on every cookie-carrying request. That is why it must return a plain answer, not throw, when there is no `account` module.
