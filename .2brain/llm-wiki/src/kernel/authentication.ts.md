---
source: src/kernel/authentication.ts
source_sha256: 66fd9df67fa689fe389456dadbdc8454fc5ddeae78ec81f014eda3527062c54b
context_sha256: 9ae4f60503e4fd81a52004bf12f2bd271d4ed1ce44e9c6bdb1cbf8aa10a0541a
generated_at: 2026-12-24T23:32:19.006404+00:00
model: claude-code:claude-sonnet-5-5
---

# src/kernel/authentication.ts

## Purpose
Declares the kernel's authentication ports: the interfaces a sign-in module (session credentials) and optional credential modules (`sk_…` API keys, `pat_…` personal tokens) implement, plus the registry and dispatch helpers the kernel uses to call them. The kernel only knows where a credential travels on the request. Modules supply what it means at boot.

Resolution has three outcomes:
- **Miss:** resolves `{ miss: reason }` for a malformed, expired, wrongly signed or revoked token.
- **Nobody:** resolves `{ ok: undefined }` for a verified token whose user no longer exists.
- **Failure:** rejects, for example when Mongo or Redis is unreachable. The guard passes this to the global error handler, not as a 401.

The guard answers both a miss and "nobody" with 401. The miss reason is what it counts and audits.

## Key elements
- **`AuthResolver`** is the sign-in module's port. It has `fromBearer`, `fromCookie`, `watchCookie`, `cookieAuthenticates()` and `clearDeadCookie(response)`.
- **`StreamWatch`** is what an SSE stream keeps: the current `context`, and a `recheck()` that survives credential rotation for the life of the session family.
- **`CredentialResolver`** has `fromBearerToken`. It resolves to a `ResolvedCredential`, which is either:
  - **`ResolvedApiKey`**: a `Caller` already floored to the key's permissions, plus a `credentialId`.
  - **`ResolvedPersonalToken`**: the `owner` context, the token's `permissions` and a `credentialId`. The kernel builds the request context from these, with rules capped at the owner's current ones.
- **Prefix constants:** `SESSION_TOKEN_PREFIX` (`ses_`), `API_KEY_TOKEN_PREFIX` (`sk_`) and `PERSONAL_TOKEN_PREFIX` (`pat_`).
- **`BEARER_CREDENTIAL_KINDS`** is `['api_key', 'personal_token']`. `BearerCredentialKind` is its element type.
- **`bearerCredentialKindOf(token)`** returns the kind a bearer token's prefix names, or `undefined`, which means a session credential.
- **`registerAuthResolver(impl)`** installs the single session resolver. The same object again is a no-op. A different object throws `'two sign-in modules installed'`.
- **`registerCredentialResolver(kind, impl)`** does the same per kind. Kinds register side by side.
- **`resolveBearer`, `resolveCookie`, `watchCookie`, `resolveCredential`** delegate to the registered resolver.
- **`clearDeadSessionCookie(response)`** and **`cookieAuthenticatesRequests()`** delegate to the registered resolver too.
- Re-exports the `Resolution` and `ResolveMissReason` types from `@types`.

## Relationships
- Imports `AuthContext`, `Caller`, `CredentialKind`, `Resolution` and `ResolveOptions` from `@types` (`src/types/auth-context.ts` and `src/types/index.ts`).
- `src/modules/admin-key/module.ts` and `resolver.ts` are the credential-module side. They plausibly register an API-key resolver through `registerCredentialResolver`. This is inferred from the neighbor graph, not visible in this file.
- `src/kernel/middlewares/authorizations.ts` is the guard that consumes these helpers. The header's "guard" 401 and error-handler behavior refers to it.
- `src/kernel/ability.ts` and `src/kernel/permissions.ts` work with the resulting contexts and permissions.
- Tests are `tests/unit/kernel/authentication.test.ts`, `tests/unit/kernel/authorizations.test.ts`, `tests/cross-cutting/authorization-keys.test.ts`, `tests/integration/app-without-modules.test.ts` and `tests/integration/kernel/session-failure-fails-closed.test.ts`.

## Notes
- Registry state is module-level (`resolver` and `credentialResolvers`), so it is global per process.
- With no session resolver registered, `resolveBearer`, `resolveCookie` and `watchCookie` resolve to a `malformed` miss. They do not throw, so the caller is treated as a guest. `cookieAuthenticatesRequests()` returns `false` and `clearDeadSessionCookie` does nothing.
- A missing credential resolver is also a `malformed` miss, because credential modules can be deleted from a build.
- Each helper wraps its call in `Promise.resolve().then(...)`. A synchronous throw from a resolver therefore becomes a rejection, which is the "Failure" outcome.
- Prefix dispatch needs no JWT parse. JWTs start with `eyJ`, so they cannot collide with `sk_`, `pat_` or `ses_`.
- `BEARER_PREFIXES` is a `Record` over `BearerCredentialKind`, so adding a kind without a prefix fails to compile.
- A fork that brands its tokens changes the prefix constants.
- See `docs/understand/security.md#_401-or-403-and-why-the-guards-agree`.
