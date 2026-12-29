---
source: src/modules/admin-key/resolver.ts
source_sha256: 22e90e636ae8188ae6fc9d17cae8fa319e27925818246915a6fa2b95041cce98
context_sha256: 66db31cdad6ba8a7bdaeb7313046b81cefad6e29e96fa9a9f8b8c4fe06563b97
generated_at: 2026-12-29T05:26:06.307739+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/admin-key/resolver.ts

## Purpose
Implements the kernel's `AuthResolver` for the admin-key module. A bearer token equal to `NODE_ADMIN_KEY` authenticates as the deployment's admin. Nothing else authenticates: there are no cookies, refresh or sign-out.

## Key elements
- `ADMIN_KEY_USER_ID` is the fixed ObjectId `'000000000000000000000001'`. It keeps rows the key writes (for example a note's owner) under the same owner across restarts.
- `adminContext()` is a private function that builds the `AuthContext` for that identity:
  - email `admin-key@invalid`, username `admin`
  - roles `{ tenant: 'admin', platform: null }`, tenant `DEPLOYMENT_TENANT_ID`
  - `amr: ['pwd']`, `verified: true`
  - `authTime` is the current time in seconds
  - `twoFactorArmed: false`
  - `authenticatorArmed: true`, because there is no second factor to arm for a shared key and a staff role is withheld without it
- `adminKeyResolver` is the exported `AuthResolver`:
  - `fromBearer` reads `adminKeyConfig().NODE_ADMIN_KEY`. It returns `{ ok: adminContext() }` if the key is set and `constantTimeEqual(key, token)` holds. Otherwise it returns `{ miss: 'invalid_signature' }`.
  - `fromCookie` and `watchCookie` always return `{ miss: 'malformed' }`.
  - `cookieAuthenticates` returns `false`.
  - `clearDeadCookie` is a no-op.

## Relationships
- `@kernel/authentication` supplies the `AuthResolver` type this object implements.
- `@kernel/access/tenant` supplies `DEPLOYMENT_TENANT_ID`, used as the admin's `tenantId`.
- `@infrastructure/security/constant-time` supplies `constantTimeEqual` for the token comparison.
- `@types` supplies the `AuthContext` type (from `src/types/auth-context.ts`, re-exported via `src/types/index.ts`).
- `./config` supplies `adminKeyConfig()`, which holds `NODE_ADMIN_KEY`.
- `module.ts` is in the same module and is the likely place the resolver is registered. This file doesn't show that.
- `tests/support/http.ts` is a graph neighbor. The file doesn't show how it uses the resolver.

## Notes
- `adminKeyResolver` must stay a single object for the module's lifetime. Registering it again is a no-op, but a new object each time would trip the kernel's two-sign-in-modules throw.
- An unset `NODE_ADMIN_KEY` authenticates nothing.
- `constantTimeEqual` is used so a wrong guess leaks no prefix of the key.
- The key is accepted only in the Authorization header. A cookie never carries it.
