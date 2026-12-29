---
source: tests/support/authenticator.ts
source_sha256: ce79845d26d0303fbc90c88c97c70f797e799691757578ee695a099b59b1e979
context_sha256: 5711e44da7cbd133843dd430d664de02f679c95c347130aa6238778f18324e80
generated_at: 2026-12-29T06:42:27.698635+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/authenticator.ts

## Purpose
Test helper that gives staff test accounts an authenticator app (TOTP). A staff role grants nothing until an authenticator is armed (`callerInScope`), so any suite signing in an account with a role needs one. The helper arms it directly on the user document with a fixed secret and produces the code that answers the login's second step.

## Key elements
- `TEST_AUTHENTICATOR_SECRET`: the fixed base32 secret (160 bits) used for every test authenticator.
- `armAuthenticator(userId, secret?)`: loads the account with credentials and pushes one enrolled `totp` entry onto `twoFactorMethods`. The entry's secret is encrypted under the entry's own id, as a real enrolment would do. It then persists through `persistTwoFactorWrite`, which also writes the derived flags. It throws if the account doesn't exist.
- `armStaffAuthenticator(email)`: looks up the user by email.
  - It returns `false` if the user isn't found.
  - It returns `true` without changes if `authenticatorEnabledAt` is already set.
  - Otherwise it checks the user's roles on the deployment tenant. If neither a tenant nor a platform role is held, it returns `false`. If a role is held, it arms the account and returns `true`.
- `withLoginCode(email, spend)`: computes a code from the test secret with `codeFor(secret, 0)` and passes it to `spend`, which performs the second login step. After that it unsets `lastUsedStep` on all of the account's `twoFactorMethods` and returns `spend`'s result.

## Relationships
- `@modules/users/friends/account` (`accountUserService`): loads the account and persists the two-factor write.
- `@modules/users/tests/factories` (`userRepository`): finds the user by email and clears `lastUsedStep`.
- `@modules/access` (`accessService.rolesOf`) and `@kernel/access/tenant` (`DEPLOYMENT_TENANT_ID`): determine whether an account holds a staff role.
- `@modules/account/two-factor/totp` (`encryptTotpSecret`): encrypts the secret for the stored entry.
- `./totp` (`codeFor`): generates the login code.
- The account, api-keys and personal-tokens integration tests listed as neighbors are consumers. They sign in staff accounts using these helpers.

## Notes
- `withLoginCode` clears `lastUsedStep` because replay protection rejects a repeated time step. A suite often signs the same account in many times within one 30-second step.
- `armStaffAuthenticator` is meant for suites that created the account with `createUser(…, 'manager')` and expect it to be armed already.
- `armAuthenticator` writes the document directly. It does not go through the enrolment flow.
