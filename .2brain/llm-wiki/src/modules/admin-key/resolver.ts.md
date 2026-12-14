---
source: src/modules/admin-key/resolver.ts
source_sha256: 22e90e636ae8188ae6fc9d17cae8fa319e27925818246915a6fa2b95041cce98
context_sha256: f91e7eb33d554802770143b0187a4464b61fe8a54e0f1fe49eb9762bc16f81c2
generated_at: 2026-12-14T08:11:07.673810+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/admin-key/resolver.ts

## Purpose
Implements the kernel's `AuthResolver` for the admin-key module. Authentication uses one shared secret instead of accounts. A bearer token equal to `NODE_ADMIN_KEY` authenticates as the deployment's admin. Nothing else authenticates: no cookie, no refresh, no sign-out.

## Key elements
- `ADMIN_KEY_USER_ID` is the fixed ObjectId `'000000000000000000000001'`. It is the single identity the key stands for. Rows the key writes, such as a note's owner, keep the same owner across restarts.
- `adminContext()` (private) builds the `AuthContext` returned on success:
  - `roles` is `{ tenant: 'admin', platform: null }`.
  - `tenantId` is `DEPLOYMENT_TENANT_ID`.
  - The email is `admin-key@invalid` and the username is `admin`.
  - `amr` is `['pwd']`, `verified` is `true`, and `authTime` is the current time in seconds.
  - `twoFactorArmed` is `false` and `authenticatorArmed` is `true`. The shared key has no second factor to arm, and a staff role is withheld without `authenticatorArmed`.
- `adminKeyResolver` is the exported `AuthResolver` object:
  - `fromBearer(token)` reads `adminKeyConfig().NODE_ADMIN_KEY` and compares it to the token with `constantTimeEqual`. It returns `{ ok: adminContext() }` on a match and `{ miss: 'invalid_signature' }` otherwise. An unset key never authenticates.
  - `fromCookie` and `watchCookie` always return `{ miss: 'malformed' }`.
  - `cookieAuthenticates` returns `false`.
  - `clearDeadCookie` is a no-op.

## Relationships
- Implements the `AuthResolver` type from `@kernel/authentication`.
- Takes `DEPLOYMENT_TENANT_ID` from `@kernel/access/tenant` for the admin context's tenant.
- Uses `constantTimeEqual` from `@infrastructure/security/constant-time` so a wrong guess leaks no prefix of the key.
- Returns the `AuthContext` type from `@types` (`src/types/auth-context.ts`, re-exported via `src/types/index.ts`).
- Reads `NODE_ADMIN_KEY` through `adminKeyConfig` in `./config`.
- `module.ts` in the same folder presumably registers the resolver. The file only says that registering it again is a no-op.

## Notes
- `adminKeyResolver` must stay a single object for the module's lifetime. Registering it again is a no-op, but a new object each time would trip the kernel's two-sign-in-modules throw.
- The key is accepted only in the Authorization header (bearer). A cookie never carries it.
- `authTime` is computed on each successful resolve, not at startup.
