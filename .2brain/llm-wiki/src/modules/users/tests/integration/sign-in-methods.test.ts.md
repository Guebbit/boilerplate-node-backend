---
source: src/modules/users/tests/integration/sign-in-methods.test.ts
source_sha256: 63117723d32f599317640bba4e13c1857ebce6303fea6376e47d03e8c5a51ccf
context_sha256: 093363df0fdf4df759a7d872ccb4a93648fbf0babe52b484f687181357d3c04b
generated_at: 2026-12-14T12:29:58.746150+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/tests/integration/sign-in-methods.test.ts

## Purpose
Integration tests for `exportSignInMethods`, which builds the "sign-in methods" section of a user data export. The section lists which OAuth providers are linked and which second factors are armed. The tests also check that nothing which could open those factors, such as secrets, codes in flight or backup-code digests, appears in the output.

## Key elements
- `LINKED_AT` and `ARMED_AT`: fixed dates, so the ISO strings in the output can be compared exactly.
- Test "lists the linked providers and the armed factors, and nothing that opens them":
  - Creates a user with a `totp` factor (secret, `lastUsedStep`) and an `email` factor (`codeHash`, `codeExpiresAt`, `codeAttempts`).
  - The user also has backup-code digests and a backup-code salt, and a linked Google account.
  - Asserts the result is exactly `{ providers: [{ provider, providerId, connectedAt }], twoFactor: [{ method, enrolledAt }] }`, with dates as ISO strings.
- Test "leaves out a factor whose setup was never confirmed": a `totp` factor with only a secret and no `enrolledAt` produces empty `providers` and `twoFactor`.
- Test "answers empty lists for an account that holds only a password": returns `{ providers: [], twoFactor: [] }`.
- Test "answers nothing for an account that is gone": a non-existent user id is expected to resolve with `toBeUndefined()`, "so the assembly omits the section".

## Relationships
- `../../services/sign-in-methods` (`src/modules/users/services/sign-in-methods.ts`): the unit under test, `exportSignInMethods(userId)`.
- `@modules/users/tests/factories` (`src/modules/users/tests/factories.ts`): provides `createUser`, which seeds users with `twoFactorMethods`, `twoFactorBackupCodes` and `twoFactorBackupCodeSalt`. It also provides `userRepository`, which the first test uses to link an OAuth account; the repository itself is defined in `src/modules/users/repository.ts`.
- `@tests/setup-test-db` (`tests/support/setup-test-db.ts`): `setupTestDb()` is called at module level to prepare the test database.

## Notes
- The first test treats the output shape as an allowlist. `toEqual` fails if the secret, code hash, attempts, expiry, `lastUsedStep` or backup-code data leak into the section.
- A factor counts as armed only once it has an `enrolledAt`. A factor with a secret but no `enrolledAt` is omitted.
- The "gone account" case expects no value (`toBeUndefined()`) rather than an empty section, so the caller can omit the section from the export.
