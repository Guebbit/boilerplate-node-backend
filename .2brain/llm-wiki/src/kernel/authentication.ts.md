---
source: src/kernel/authentication.ts
source_sha256: 6ff4529a7ca0dbd84fd6dcab8b7e91e2b6c83cfe88b60bb843337820ca728a70
context_sha256: a566dff322b6a7fb8d5048e584d6a87e95b2ee22caac191b7657ddb29886b4fe
generated_at: 2026-12-29T05:24:35.792441+00:00
model: claude-code:claude-sonnet-5-5
---

# src/kernel/authentication.ts

## Purpose
Declares the kernel's "who is making this request" port. A sign-in module supplies the session resolver at boot, and credential modules supply resolvers for `sk_`/`pat_` bearer tokens. The file holds the registry, the credential-prefix dispatch helpers, and thin async wrappers that fall back to a `malformed` miss when no resolver is installed.

Resolution has three outcomes, and callers rely on the difference:
- **Miss:** resolves `{ miss: reason }` (malformed, expired, wrongly signed, revoked).
- **Nobody:** resolves `{ ok: undefined }` (the token verified, but the user no longer exists).
- **Failure:** rejects (Mongo/Redis down, or an unexpected error). This is never reported as bad credentials. The guard passes it to the global error handler.

## Key elements
- **`AuthResolver`** is the session port, implemented by a sign-in module. Its members are `fromBearer`, `fromCookie`, `watchCookie`, `cookieAuthenticates()` and `clearDeadCookie(response)`.
- **`StreamWatch`** is what an SSE stream holds: the current `context` and a `recheck()` that keeps working across credential rotation for the life of the session family.
- **`CredentialResolver`** has `fromBearerToken(token)`. It returns a `ResolvedCredential`, which is either:
  - `ResolvedApiKey`: `{kind: 'api_key', caller, credentialId}`, with a caller already floored to the key's permissions.
  - `ResolvedPersonalToken`: `{kind: 'personal_token', owner, permissions, credentialId}`.
- **Prefix constants:** `SESSION_TOKEN_PREFIX` (`ses_`), `API_KEY_TOKEN_PREFIX` (`sk_`) and `PERSONAL_TOKEN_PREFIX` (`pat_`).
- **`BEARER_CREDENTIAL_KINDS`** and **`BearerCredentialKind`** list `api_key` and `personal_token`. A private exhaustive `BEARER_PREFIXES` record maps each kind to its prefix.
- **`bearerCredentialKindOf(token)`** returns the kind a token's prefix names, or `undefined`, which means a session credential.
- **`hasSession(request)`** returns `request.credentialKind === 'session'`.
- **`registerAuthResolver(impl)`** installs the single session resolver. Registering the same object again is a no-op. A different object throws `'two sign-in modules installed'`.
- **`registerCredentialResolver(kind, impl)`** does the same per kind.
- **Resolve wrappers:**
  - `resolveBearer`, `resolveCookie` and `watchCookie` call the session resolver.
  - `resolveCredential(kind, token)` calls the credential resolver for that kind.
  - Each defers the call inside a promise, so a synchronous throw becomes a rejection.
- **`clearDeadSessionCookie(response)`** delegates to the resolver, and does nothing when none is installed.
- **`cookieAuthenticatesRequests()`** returns `false` when no resolver is installed.
- It also re-exports the `Resolution` and `ResolveMissReason` types.

## Relationships
- `src/kernel/middlewares/authorizations.ts` holds `getAuth`, which dispatches on these prefixes and calls the resolve functions. It is also what sets `request.credentialKind`, which `hasSession` reads. The guard records misses by reason and logs a "nobody" without counting it.
- `src/types/auth-context.ts` and `src/types/index.ts` supply `AuthContext`, `Caller`, `CredentialKind`, `Resolution` and `ResolveOptions`, which this file imports from `@types`.
- `src/modules/admin-key/module.ts` and `src/modules/admin-key/resolver.ts` are in this file's graph neighborhood. They fit the credential-module role, which registers resolvers from `onRegistered`. The file content itself doesn't show how they interact with it.
- `tests/unit/kernel/authentication.test.ts` is the direct unit test. The other listed tests cover the authorization guard and fail-closed session behavior.
- `src/kernel/ability.ts`, `src/kernel/permissions.ts` and `src/kernel/staff-read.ts` are graph neighbors. This file doesn't reference them directly.

## Notes
- **Mapping to HTTP status:** a session bearer gets 401 for both a miss and a "nobody", except on `security: []` operations, so a bad token and a deleted account look alike. An `sk_`/`pat_` miss is 401 everywhere. Where sessions live in a cookie, a dead cookie is cleared and the request continues as a guest. An SSE stream answers 401 instead.
- **Dispatch:** `sk_` and `pat_` can't collide with a JWT, which always starts `eyJ`. That is why `getAuth` can dispatch on the prefix string alone.
- **`credentialKind` and `authContext`:**
  - `authContext` alone doesn't mean a session. `requirePermissionViaCookie` writes it from the cookie for SSE streams, and personal tokens carry their owner's context.
  - In `jwt` mode, only `getAuth` sets `credentialKind: 'session'`, so a cookie can't become a second way to hold a session on ordinary routes.
- **Missing resolvers:** with no resolver registered (a deletable module), the result is a `malformed` miss and the guard answers 401. For cookies there are no sessions at all.
- **Personal tokens:** per the docs, the kernel builds the request context from `ResolvedPersonalToken`, with rules capped at the owner's current ones, so a resolver can't grant more than the token holds.
- **Branding:** a fork that brands its tokens changes the prefix constants, for example `PERSONAL_TOKEN_PREFIX`.
- **State:** the resolver registries are module-level mutable state.
