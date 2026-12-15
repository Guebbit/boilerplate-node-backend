---
source: tests/support/credentials.ts
source_sha256: 6b64ba057c0074b5baf8818ceea39dd653026206f402474750610aedc02cb4b8
context_sha256: 64cf767923d153205c09514fae9251eb76a9bcc3fa49453ebbb63d1b4379d2d3
generated_at: 2026-12-14T13:25:07.531788+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/credentials.ts

## Purpose
Test helper that produces a real `sk_...` API-key credential for tests that drive the mounted request chain. It goes through the real `mint` service instead of using a fixture. The secret has to be one `resolveCredential` actually recognises, and the minter has to hold the keys, because `mint` refuses a superset.

## Key elements
- `credentialHolding(permissions: string[]): Promise<string>`:
  - Creates a verified admin user with `createUser({ verifiedAt: new Date() }, 'admin')`.
  - Arms an authenticator for that user with `armAuthenticator`.
  - Builds a `TenantCallerContext` for the user: tenant scope, `unrestricted: false`, `system: false`, `analyticsConsent: false`, and the given `permissions`.
  - Calls `mint` with the name `'partner integration'`, the given permissions, and an expiry 7 days out (`7 * DAY_MS`).
  - Returns the plaintext secret, for an `Authorization: Bearer` header.
  - Throws `'mint failed in test setup'` if `mint` fails or returns no data.
- `credentialOf(secret)`: runs `resolveCredential` and returns the `ResolvedCredential`, or `undefined` if the credential was refused. It unwraps the `{ ok }` wrapper so a test can assert directly on the caller.

## Relationships
- `@kernel/access/tenant`: supplies `DEPLOYMENT_TENANT_ID`, used as the caller's `tenantId`.
- `@kernel/authentication`: supplies `resolveCredential` and the `ResolvedCredential` type, which `credentialOf` wraps.
- `@modules/api-keys/services/api-keys`: supplies `mint`, which creates the key.
- `@modules/users/tests/factories`: supplies `createUser`, which creates the admin minter.
- `./authenticator`: supplies `armAuthenticator`, which arms the minter's authenticator app.
- `@types` (`TenantCallerContext`) and `@domain-primitives/time` (`DAY_MS`): supply the context type and the expiry arithmetic.
- Consumers are the api-keys integration tests (`api-keys`, `global-limit-refund`, `revoked-by-account`, `revoked-by-authenticator-removal`, `sessions-revoked-outbox`) and the audit-logs, locales and users contract tests.

## Notes
- The caller's `tenantId` must be `DEPLOYMENT_TENANT_ID`, not `TEST_TENANT_ID`. `createUser` writes the minter's membership under the deployment tenant, and `resolveCredential` re-reads what the minter holds now instead of trusting the snapshot. With a mismatch, minting succeeds but the credential resolves to no permissions. That surfaces as a 403 and looks like a guard bug.
- The minter's staff role counts only while an authenticator app is armed. The same rule applies to keys and to sessions, which is why `armAuthenticator` is called.
- The minter is an admin, so any declared permission key can be minted.
