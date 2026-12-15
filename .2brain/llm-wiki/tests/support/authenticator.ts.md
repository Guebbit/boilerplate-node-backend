---
source: tests/support/authenticator.ts
source_sha256: ce79845d26d0303fbc90c88c97c70f797e799691757578ee695a099b59b1e979
context_sha256: 9c9ce700795a01136a632ab114112bfe38cb72f29697a0a9b5c6946a33ca3b42
generated_at: 2026-12-14T13:23:01.863888+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/authenticator.ts

## Purpose
Test helper that gives staff test accounts an authenticator app (TOTP second factor). A staff role grants nothing until an authenticator is armed, so every account a suite signs in with a role needs one. The helper writes the authenticator straight onto the user document with a fixed secret. It then answers the login's second step with a code computed from that secret.

## Key elements
- `TEST_AUTHENTICATOR_SECRET`: the fixed base32 secret (160 bits) used for every test authenticator.
- `armAuthenticator(userId, secret?)`: loads the account with credentials through `accountUserService.findByIdWithCredentials`. It pushes one enrolled `totp` entry onto `twoFactorMethods`, with a new `_id` and `enrolledAt`. The secret is encrypted with `encryptTotpSecret` under the entry's own id. It saves with `persistTwoFactorWrite`, which also writes the derived flags. It throws if the account doesn't exist.
- `armStaffAuthenticator(email)`: looks the user up by email. It returns `false` if there is no user. It returns `true` if `authenticatorEnabledAt` is already set. Otherwise it reads `accessService.rolesOf(user.id, DEPLOYMENT_TENANT_ID)`. If both the `tenant` and `platform` roles are `null`, it returns `false`. If either role is set, it arms the account and returns `true`.
- `withLoginCode(email, spend)`: computes a code with `codeFor(TEST_AUTHENTICATOR_SECRET, 0)` and passes it to `spend`. After `spend` resolves, it unsets `lastUsedStep` on every `twoFactorMethods` entry for that email, then returns `spend`'s result.

## Relationships
- `@modules/users/friends/account` (`accountUserService`): used to load and persist the user for arming.
- `@modules/account/two-factor/totp`: supplies `encryptTotpSecret`, so the stored entry has the same shape and encryption as a real enrolment.
- `@modules/access` (`accessService`) and `@kernel/access/tenant` (`DEPLOYMENT_TENANT_ID`): used to decide whether an account holds a staff role.
- `@modules/users/tests/factories` (`userRepository`): used for the lookup by email and for clearing `lastUsedStep`.
- `./totp` (`codeFor`): computes the one-time code.
- Callers and neighbours: `tests/integration/staff-second-factor.test.ts`, `src/modules/api-keys/tests/integration/api-keys.test.ts`, `tests/support/credentials.ts` and `tests/support/http.ts` sit in the same test-support graph. This file doesn't import them, and the file content doesn't show which of them call it.

## Notes
- `withLoginCode` clears `lastUsedStep` because replay protection refuses a repeated time step. A suite may sign the same account in many times within one 30-second step.
- `armStaffAuthenticator` returns `false` for accounts without a staff role, so it is safe to call on any account.
