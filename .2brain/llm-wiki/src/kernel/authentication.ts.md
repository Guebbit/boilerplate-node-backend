---
source: src/kernel/authentication.ts
source_sha256: 66fd9df67fa689fe389456dadbdc8454fc5ddeae78ec81f014eda3527062c54b
context_sha256: 014e8d90ff5204d90bf4eb8c0d9923fe8c6e5fd4afdb2d8f6967149b6160b46d
generated_at: 2026-12-24T23:47:52.516626+00:00
model: claude-code:claude-sonnet-5-5
---

# src/kernel/authentication.ts

## Purpose
Declares the kernel's "who is making this request" port. A sign-in module supplies the session resolver at boot, and credential modules supply resolvers for machine credentials. The kernel holds the registries, the credential-prefix constants and the dispatch helpers. The dispatch between credential kinds is a kernel concern, which is why it lives here and not in a sign-in module.

Resolution has three outcomes that callers rely on:
- **Miss:** resolves `{ miss: reason }` (malformed, expired, wrongly signed or revoked).
- **Nobody:** resolves `{ ok: undefined }` (the token verified but the user no longer exists).
- **Failure:** rejects (for example Mongo or Redis is unreachable). The guard hands this to the global error handler, and it is never reported as bad credentials.

The guard answers both a miss and "nobody" with 401. The miss reason is what the guard counts and audits.

## Key elements
- **`AuthResolver`** is the port a sign-in module implements. Its members are:
  - `fromBearer` and `fromCookie` resolve a token to an `AuthContext`, or to `undefined` for nobody.
  - `watchCookie` returns a `StreamWatch`.
  - `cookieAuthenticates()` says whether the cookie authenticates every route or only the SSE streams. It is answered per call because it follows the deployment's session mode.
  - `clearDeadCookie(response)` clears a cookie that can never work again.
- **`StreamWatch`** is what an SSE stream holds between connect and its periodic recheck. It has the current `context` and a `recheck()` that keeps working while the session's family lives, even if its credential is rotated or replaced.
- **`registerAuthResolver(impl)`** installs the single session resolver. Registering the same object again is a no-op. Registering a different one throws `'two sign-in modules installed'`.
- **`registerCredentialResolver(kind, impl)`** does the same per `BearerCredentialKind`. Different kinds register side by side, and a different object for the same kind throws.
- **`resolveBearer`, `resolveCookie`, `watchCookie`** delegate to the registered session resolver. With no resolver registered they resolve to `{ miss: 'malformed' }`.
- **`clearDeadSessionCookie(response)`** delegates to the resolver, and is a no-op if none is registered.
- **`cookieAuthenticatesRequests()`** returns `false` when no resolver is registered.
- **`resolveCredential(kind, token)`** delegates to the credential resolver for that kind. A missing resolver gives a `malformed` miss, not a throw.
- **Prefix constants:**
  - `SESSION_TOKEN_PREFIX` is `'ses_'`.
  - `API_KEY_TOKEN_PREFIX` is `'sk_'`.
  - `PERSONAL_TOKEN_PREFIX` is `'pat_'`.
- **`BEARER_CREDENTIAL_KINDS`**, **`BearerCredentialKind`** and **`bearerCredentialKindOf(token)`** map a bearer token's prefix to `'api_key'` or `'personal_token'`. They return `undefined` for a session credential.
- **`ResolvedApiKey`, `ResolvedPersonalToken`, `ResolvedCredential`, `CredentialResolver`** are the types for machine credentials:
  - An API key resolves to a `Caller` already floored to the key's permissions, plus a `credentialId`.
  - A personal token resolves to its `owner` (an `AuthContext`), its `permissions` and a `credentialId`. The kernel builds the request context from these, with rules capped at the owner's current ones.
- It re-exports the `Resolution` and `ResolveMissReason` types from `@types`.

## Relationships
The resolver and credential-resolver registries are filled by the account and api-keys modules. The neighbor list also includes the account session files, but only the module-level link is stated in this file.
- **`src/modules/account/module.ts`** and **`src/modules/api-keys/module.ts`** are the likely installers. The file says registration happens in the owning module's `onRegistered`.
- **`src/modules/account/session/*`** (`resolver.ts`, `cookie-strategy.ts`, `jwt-strategy.ts`, `strategy.ts` and others) is where a sign-in module's resolver would be built. The file itself only says that a sign-in module knows what the credential is, such as a signed access token or an opaque `ses_…` id.
- **`src/modules/api-keys/credentials.ts`** is the credential module that would implement `CredentialResolver`.
- **`src/kernel/middlewares/authorizations.ts`** is the guard that consumes these helpers. The header says the guard answers misses with 401 and counts and audits the reason.
- **`src/kernel/ability.ts`** and **`src/kernel/permissions.ts`** are the kernel authorization neighbors.

## Notes
- The prefix test is safe because a JWT is base64url of `{"alg"` and so always starts `eyJ`. It can collide with neither `sk_`, `pat_` nor `ses_`.
- Every resolve helper wraps its call in `Promise.resolve().then(...)`. A synchronous throw from a resolver therefore becomes a rejection.
- A missing session resolver is treated as "guest" (a `malformed` miss), not an error. A missing credential resolver is treated the same way, because credential modules can be deleted from a build.
- `BEARER_PREFIXES` is a `Record` over `BearerCredentialKind`, so adding a kind without a prefix fails to compile.
- Module-level state (`resolver`, `credentialResolvers`) is held in this file, and nothing here unregisters a resolver.
- Detail on the 401/403 reasoning is in `docs/understand/security.md#_401-or-403-and-why-the-guards-agree`.
