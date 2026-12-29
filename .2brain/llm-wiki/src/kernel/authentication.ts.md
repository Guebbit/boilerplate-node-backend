---
source: src/kernel/authentication.ts
source_sha256: 6ff4529a7ca0dbd84fd6dcab8b7e91e2b6c83cfe88b60bb843337820ca728a70
context_sha256: 3db5e7af8ae01f22043851ca2be55e2b8c0c3d7e287ece82e7734a171e364ea1
generated_at: 2026-12-29T06:13:40.266949+00:00
model: claude-code:claude-sonnet-5-5
---

# src/kernel/authentication.ts

## Purpose
Declares the kernel's "who is making this request" port. A sign-in module installs an `AuthResolver` at boot, and credential modules install per-kind resolvers for machine credentials. This file holds the registries, the credential prefixes, and thin resolve wrappers that tolerate a build with no resolver installed. It exists so the kernel owns the dispatch between credential paths while sign-in and credential modules own what the credentials are.

Resolution has three outcomes, and callers depend on the difference:
- **Miss:** resolves `{ miss: reason }` (malformed, expired, wrongly signed or revoked).
- **Nobody:** resolves `{ ok: undefined }` (token verified, user no longer exists).
- **Failure:** rejects (for example Mongo or Redis unreachable). The guard passes it to the global error handler. It is never reported as bad credentials.

## Key elements
- `AuthResolver`: the session-credential port, with these methods:
  - `fromBearer`
  - `fromCookie`
  - `watchCookie`
  - `cookieAuthenticates()`
  - `clearDeadCookie(response)`
- `StreamWatch`: what an SSE stream keeps between connect and recheck. It holds the current `context` and a `recheck()` that follows the session's family across credential rotation.
- `registerAuthResolver(impl)`: installs the single session resolver. Registering the same object again is a no-op. Registering a different one throws `'two sign-in modules installed'`.
- `CredentialResolver` / `registerCredentialResolver(kind, impl)`: the same pattern, per bearer kind (`api_key`, `personal_token`).
- `ResolvedApiKey`, `ResolvedPersonalToken`, `ResolvedCredential`: what machine credentials resolve to.
  - An API key resolves to a `Caller`.
  - A personal token resolves to its `owner` `AuthContext` plus its `permissions`.
  - Both carry a `credentialId` for the audit trail.
- Prefix constants: `SESSION_TOKEN_PREFIX` (`ses_`), `API_KEY_TOKEN_PREFIX` (`sk_`), `PERSONAL_TOKEN_PREFIX` (`pat_`).
- `BEARER_CREDENTIAL_KINDS` / `BearerCredentialKind`: the non-session kinds. `BEARER_PREFIXES` is an exhaustive `Record` over them, so a new kind must have a prefix.
- `bearerCredentialKindOf(token)`: returns the kind a bearer token's prefix names, or `undefined` for a session credential.
- `hasSession(request)`: true only when `request.credentialKind === 'session'`.
- Resolve wrappers: `resolveBearer`, `resolveCookie`, `watchCookie`, `resolveCredential(kind, token)`, `clearDeadSessionCookie`, `cookieAuthenticatesRequests`.
  - Each delegates to the registered resolver.
  - With none registered, resolvers return a `malformed` miss, `clearDeadSessionCookie` does nothing, and `cookieAuthenticatesRequests` returns `false`.
- Re-exports the `Resolution` and `ResolveMissReason` types from `@types`.

## Relationships
- `src/kernel/middlewares/authorizations.ts`: its `getAuth` dispatches on the prefixes, calls the resolve wrappers, and is the only thing that sets `request.credentialKind`, which `hasSession` reads. The guard also records misses by reason and handles the cookie and stream cases described in the module doc.
- `src/modules/account/session/*` (`resolver.ts`, `cookie-strategy.ts`, `jwt-strategy.ts`, `jwt.ts`, `strategy.ts`, `session-id.ts`, `family-liveness.ts`) and `src/modules/account/module.ts`: the sign-in side. They supply the `AuthResolver` implementation, and the module's `onRegistered` hook installs it. `session-id.ts` and its unit test deal with the opaque `ses_…` ids.
- `src/modules/api-keys/credentials.ts`: the credential-module side, supplying a `CredentialResolver` for `sk_`/`pat_` tokens.
- `src/modules/account/controllers/get-oauth-callback.ts`: part of the account module's sign-in flow. The file itself shows no direct interaction.
- `src/kernel/ability.ts`, `permissions.ts`, `staff-read.ts`: neighbors in the kernel's authorization layer. The file shows no direct interaction. It only uses `AuthContext` and `Caller` from `@types`.

## Notes
- A session bearer gets 401 for both a miss and a nobody, except on a `security: []` operation. A bad token and a deleted account therefore look alike. An `sk_`/`pat_` miss is 401 everywhere.
- Where sessions live in a cookie, a dead cookie is cleared and the request continues as a guest. A stream answers 401 instead.
- A "nobody" is logged without being counted. A miss is recorded by its reason.
- `authContext` alone does not mean a session. `requirePermissionViaCookie` sets it from the cookie for SSE streams, and personal tokens carry their owner's context too. In `jwt` mode the cookie must not become a second session path on ordinary routes, so use `hasSession`.
- The prefixes cannot collide with a JWT, which starts with `eyJ`. That is what lets dispatch work on the prefix alone.
- A fork that brands its tokens changes `PERSONAL_TOKEN_PREFIX`.
- The resolver wrappers call `Promise.resolve().then(...)`. A synchronous throw from a resolver therefore becomes a rejection instead of escaping.
- The resolver registries are module-level state, so the install order is a boot concern of the owning modules.
