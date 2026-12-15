---
source: src/kernel/authentication.ts
source_sha256: e35cb261c41d9ac0c001bb4edf89fd2700cca7e71ca67da951ad6dee913767c7
context_sha256: fdc320def58408b7c8bc4c89f84bba9683c012c3b5e396ff3adc281b02f07583
generated_at: 2026-12-14T11:02:57.729559+00:00
model: claude-code:claude-sonnet-5-5
---

# src/kernel/authentication.ts

## Purpose
Declares the kernel's "who is making this request" port. A sign-in module supplies an `AuthResolver` at boot, and an optional credential module supplies a `CredentialResolver` for `sk_…` machine keys. The kernel owns the port and the dispatch between the two credential paths, and it stays ignorant of what a credential actually is.

Resolvers report three outcomes:
- **Miss:** resolves `{ miss: reason }` for a malformed, expired, wrongly signed or revoked token.
- **Nobody:** resolves `{ ok: undefined }` when the token verified but the user no longer exists.
- **Failure:** rejects, for example when Mongo or Redis is unreachable. The guard passes this to the global error handler.

## Key elements
- `AuthResolver` is the interface a sign-in module implements:
  - `fromBearer` and `fromCookie` resolve a token to an `AuthContext`.
  - `watchCookie` returns a `StreamWatch`.
  - `cookieAuthenticates()` says whether the cookie authenticates every route or only the SSE streams. It is answered per call because it follows the session mode.
  - `clearDeadCookie` clears a cookie the resolver refused.
- `StreamWatch` is what an SSE stream keeps: the current `context`, and a `recheck()` that survives credential rotation for as long as the session family lives.
- `CredentialResolver` has a single method, `fromBearerToken`, which returns a `ResolvedCredential`. `ResolvedCredential` is a `Caller` already floored to the credential's permissions, plus a `credentialId` for audit.
- `registerAuthResolver` and `registerCredentialResolver` install the resolvers, normally from a module's `onRegistered`. Registering the same object again is a no-op. Registering a different one throws `'two sign-in modules installed'`. Both functions throw that same message, including the credential one.
- `SESSION_TOKEN_PREFIX` (`'ses_'`) and `API_KEY_TOKEN_PREFIX` (`'sk_'`) are plain strings the dispatch can test.
- `resolveBearer`, `resolveCookie`, `watchCookie`, `clearDeadSessionCookie` and `cookieAuthenticatesRequests` are thin wrappers over the registered resolver.
- `resolveCredential` is the wrapper for the `sk_…` machine-to-machine path.
- The file re-exports the `Resolution` and `ResolveMissReason` types from `@types`.

## Relationships
- **`src/modules/account/*`:** the account module is the sign-in module. Its `module.ts` registers the `AuthResolver`, and its session files (`resolver.ts`, `strategy.ts`, `cookie-strategy.ts`, `jwt-strategy.ts`, `jwt.ts`, `session-id.ts`, `family-liveness.ts`) implement the credential handling the port abstracts. `get-oauth-callback.ts` and `src/modules/account/tests/unit/session-id.test.ts` also touch this file.
- **`src/modules/api-keys/*`:** the api-keys module is the credential module. Its `module.ts` registers the `CredentialResolver`, and `src/modules/api-keys/services/resolver.ts` and `credentials.ts` implement or consume the `sk_` side. `src/modules/api-keys/tests/integration/activity.test.ts` also touches it.
- **`src/kernel/middlewares/authorizations.ts`:** the guard that consumes the resolve functions. It answers both a miss and a deleted user with 401, and it counts and audits the miss reason.

## Notes
- With no sign-in module registered, every resolve returns a `malformed` miss. The caller is a guest rather than an error, and `cookieAuthenticatesRequests()` returns `false`.
- With no credential module registered, `resolveCredential` also returns a `malformed` miss instead of throwing. A credential module can be deleted from a build, but a sign-in module cannot.
- The prefixes are what make dispatch safe. A JWT always starts with `eyJ`, so it can never collide with `sk_` or `ses_`. This lets `getAuth` dispatch on the prefix string alone, without trying a JWT parse first.
- The resolve wrappers call the resolver inside `Promise.resolve().then(...)`, so a synchronous throw from a resolver becomes a rejection.
- The `resolver` and `credentialResolver` variables are module-level singletons.
