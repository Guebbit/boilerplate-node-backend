---
source: src/kernel/authentication.ts
source_sha256: e35cb261c41d9ac0c001bb4edf89fd2700cca7e71ca67da951ad6dee913767c7
context_sha256: 362e43584d21652711a0ae63e19f504f441954968e0b531ae642b4c354a82a85
generated_at: 2026-12-14T08:07:30.401806+00:00
model: claude-code:claude-sonnet-5-5
---

# src/kernel/authentication.ts

## Purpose
Declares the kernel's "who is making this request" port. A sign-in module supplies an `AuthResolver` at boot, and an optional credential module supplies a `CredentialResolver` for `sk_…` machine keys. The kernel only knows where credentials travel on a request, and this file holds the registration slots and the safe wrapper functions callers use.

## Key elements
- **`AuthResolver`** (interface): the sign-in module's contract. It has `fromBearer`, `fromCookie`, `watchCookie`, `cookieAuthenticates` and `clearDeadCookie`.
- **`StreamWatch`**: what an SSE stream holds. It has the current `context` and a `recheck()` that keeps working across credential rotation for the session's whole family.
- **`CredentialResolver`** and **`ResolvedCredential`**: `fromBearerToken(token)` resolves to `{ caller, credentialId }`. The caller is already floored to the credential's permissions, and the id is for the audit trail.
- **`registerAuthResolver` / `registerCredentialResolver`**: install the resolver in a module-level slot. Registering the same object again is a no-op. Registering a different one throws `'two sign-in modules installed'`. Both functions throw the same message.
- **`resolveBearer`, `resolveCookie`, `watchCookie`, `resolveCredential`**: wrappers that delegate to the registered resolver.
- **`clearDeadSessionCookie`**: clears a cookie the resolver refused.
- **`cookieAuthenticatesRequests`**: returns whether the cookie authenticates every route.
- **`SESSION_TOKEN_PREFIX`** (`'ses_'`) and **`API_KEY_TOKEN_PREFIX`** (`'sk_'`): plain strings for dispatch. They cannot collide with a JWT (`eyJ…`) or with each other.
- Re-exports the `Resolution` and `ResolveMissReason` types from `@types`.

## Relationships
- **`src/types/auth-context.ts` / `src/types/index.ts`**: the file imports `AuthContext`, `Caller`, `Resolution` and `ResolveOptions` from `@types` and re-exports `Resolution` and `ResolveMissReason`.
- **`src/modules/admin-key/module.ts` and `resolver.ts`**: this is the likely credential-module side. The module would register its resolver through `registerCredentialResolver` in `onRegistered`, and the resolver would implement `CredentialResolver`.
- **`src/kernel/middlewares/authorizations.ts`**: the guard consumes these functions. The header comment says the guard maps misses and "nobody" to 401, counts and audits the miss reason, and passes rejections to the global error handler.
- **Tests**: `tests/unit/kernel/authentication.test.ts` covers this file directly. `authorizations.test.ts`, `app-without-modules.test.ts` and `session-failure-fails-closed.test.ts` exercise it through the guard, with no modules, and with session failures.

## Notes
- **Three outcomes** (see the header):
  - A **miss** resolves `{ miss: reason }`.
  - **Nobody** resolves `{ ok: undefined }`, meaning the token verified but the user is gone.
  - A **failure** rejects. This is never treated as "bad credentials", so the guard fails closed through the error handler.
- **Unregistered resolvers**: with no sign-in module, session functions return a `malformed` miss, so the caller is a guest. `cookieAuthenticatesRequests` returns `false` and `clearDeadSessionCookie` does nothing. With no credential module, `resolveCredential` also returns a `malformed` miss rather than throwing. The credential module is deletable, but a sign-in module is treated as load-bearing.
- The wrappers start with `Promise.resolve().then(...)`. A synchronous throw from a resolver therefore becomes a rejection.
- `API_KEY_TOKEN_PREFIX` lives in the kernel because choosing between the JWT/session path and the key path is a kernel concern. `getAuth` dispatches on this prefix alone.
- `cookieAuthenticates` is answered per call because it follows the deployment's session mode.
- The state is module-level and mutable. It is set once at boot.
