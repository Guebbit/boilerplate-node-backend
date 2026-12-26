---
source: tests/support/authenticator.ts
source_sha256: ce79845d26d0303fbc90c88c97c70f797e799691757578ee695a099b59b1e979
context_sha256: b0e7358b59c335aa54234348849c92c278b495f4f4017e2743f09856c32735b4
generated_at: 2026-12-25T00:50:25.240328+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/authenticator.ts

## Purpose
Test helper that gives staff test accounts an authenticator app (TOTP). A staff role grants nothing until an authenticator is armed (`callerInScope`), so any account a suite signs in with a role needs one. The authenticator is written straight onto the user document with a fixed secret. The login's second step is then answered with a code computed from that secret.

## Key elements
- `TEST_AUTHENTICATOR_SECRET`: the fixed base32 secret (160 bits, the RFC 4226 size) used by every test authenticator.
- `armAuthenticator(userId, secret?)`: loads the account with credentials via `accountUserService.findByIdWithCredentials` and pushes one enrolled `totp` entry onto `twoFactorMethods`. The entry's secret is encrypted with `encryptTotpSecret` under the entry's own id. It then saves with `persistTwoFactorWrite`, which also writes the derived flags. It throws if the account doesn't exist.
- `armStaffAuthenticator(email)`: looks up the user by email and arms an authenticator only if the account holds a staff role and has none yet. It resolves to `true` if the account is armed afterwards. It resolves to `false` if the user is missing or has neither a tenant nor a platform role.
- `withLoginCode(email, spend)`: computes a code with `codeFor(TEST_AUTHENTICATOR_SECRET, 0)` and passes it to `spend`, which runs the login's second step. Afterwards it unsets `lastUsedStep` on all of that account's `twoFactorMethods`, then returns `spend`'s result.

## Relationships
- `@modules/users/friends/account` (`accountUserService`): used to load the user and persist the two-factor write.
- `@modules/users/tests/factories` (`userRepository`): used to find the user by email and to reset `lastUsedStep`.
- `@modules/access` (`accessService`) and `@kernel/access/tenant` (`DEPLOYMENT_TENANT_ID`): used to check whether the account holds a staff role (tenant or platform) on the deployment tenant.
- `@modules/account/two-factor/totp` (`encryptTotpSecret`): encrypts the secret the same way real enrolment would.
- `./totp` (`codeFor`): generates the login code.
- The integration tests in the account, api-keys and personal-tokens modules sit next to this file in the dependency graph. The file itself doesn't show which of its exports each one uses.

## Notes
- `withLoginCode` clears `lastUsedStep` because replay protection refuses a repeated time step. A suite signs the same account in many times within one 30-second step.
- `armStaffAuthenticator` is meant for suites that created the account with `createUser(…, 'manager')` and expect it to be armed already.
