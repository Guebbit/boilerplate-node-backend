---
source: src/modules/users/services/sign-in-methods.ts
source_sha256: 8f7bec960413c3d96a8c2ef44bdb22265de84a8b15e5c2c4e2ff3891733aef26
context_sha256: fc83364069ad928a48bfaffeed8122777b439e140bd7e9129a8250986f373db4
generated_at: 2026-12-14T12:25:08.640722+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/services/sign-in-methods.ts

## Purpose
Builds the `signInMethods` section of the account data export. It reports which ways into an account exist (linked OAuth providers and enrolled second factors) as facts about the account. It exists because linked provider identities count as personal data (GDPR Art. 4(1), answered under Art. 15 access requests). They sit on the User document behind `select: false`, so the `profile` section doesn't include them. The file's header points to `docs/modules/users.md#what-this-module-adds-to-the-data-export`.

## Key elements
- `exportSignInMethods(userId: string): Promise<ExportSignInMethods | undefined>` is the only export.
  - It loads the user with `userRepository.findByIdWithCredentials`.
  - `providers` is built from `oauthAccounts`. Each entry has `provider`, `providerId` and `connectedAt` as an ISO string.
  - `twoFactor` is built from `twoFactorMethods`. Each entry has `method` and `enrolledAt` as an ISO string.
  - It returns `undefined` if the user doesn't exist.

## Relationships
- `src/modules/users/repository.ts`: imported as `userRepository` (via `../repository`). It is the only data source, and the file calls its `findByIdWithCredentials` method.
- `src/types/index.ts`: imported through the `@types` alias. It supplies the `ExportSignInMethods` return type.
- `src/modules/users/module.ts`: listed as a neighbor, but this file doesn't reference it.
- `src/modules/users/tests/integration/sign-in-methods.test.ts`: the integration test for this section.

## Notes
- The export is allow-listed field by field. It deliberately leaves out second-factor secrets, codes in flight and their delivery state, backup code digests, and the password hash.
- Two-factor entries without `enrolledAt` (setup abandoned partway) are dropped, because they never guarded a login.
- When the account is missing, the function returns `undefined`. The export assembly then omits the section, and the `profile` section is what answers the 404.
