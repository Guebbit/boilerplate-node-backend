---
source: src/modules/users/factories.ts
source_sha256: b6a3b5f9dd3e4a4316baef2c813a7d7bd84d9b720c3425f9013124502a92b95e
context_sha256: 752f7d4ccb18e43688c7a147ba8a5ee1eb1636c31e568077c6962fc0df84239b
generated_at: 2026-12-29T06:35:00.177186+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/factories.ts

## Purpose
Builds user fixtures for the seed accounts in `scenarios/users.ts` and for any test that needs a person. It deliberately sets no schema defaults (`locale`, `active` and `verifiedAt` are filled by `./model`), so a seeded row shows what the schema really does. The password stays plaintext in the fixture, because `userSchema`'s pre-save hook hashes it on the way into Mongo.

## Key elements
- `PLAIN_PASSWORD` is the default password for fixtures (`'Fx7$qLwZ9m!'`). It is exported so login tests can use the same string. It satisfies the signup policy (`CreateUserBody.shape.password`). It is deliberately not in the breached-passwords list, which does contain `Password1!`.
- `UserOverrides` is the set of fields a caller may pin. It is derived from `OverridesFor<User>`, with `verifiedAt`, `analyticsConsentAt`, `purgeAt` and `role` omitted. It then adds:
  - `deletedBy`, `purgeAt`, `unverifiedDueAt` and `unverifiedRemindersDue`, which are not on the wire or only partly so.
  - `password`, `twoFactorMethods`, `authenticatorEnabledAt`, `twoFactorBackupCodes` and `twoFactorBackupCodeSalt`.
  - `verifiedAt` and `analyticsConsentAt`, widened to `Date | string`.
- `UserFixture` is `Partial<UserDocument>` with a required `_id`, ready for `userRepository.create`.
- `makeUser(overrides)` returns a `UserFixture`:
  - `identityOf` supplies `id`, `createdAt` and `updatedAt`.
  - Defaults are `username: 'testuser'`, `email: 'user@example.com'` and `password: PLAIN_PASSWORD`.
  - The date fields `deletedAt`, `twoFactorEnabledAt`, `verifiedAt`, `analyticsConsentAt` and `termsAcceptedAt` are converted with `toDate`.
  - The remaining fields are spread in, and `stripUndefined` drops any left undefined so the schema defaults apply.

## Relationships
- `@infrastructure/persistence/factories` provides `identityOf`, `toDate` and the `OverridesFor` type.
- `@infrastructure/object-guards` provides `stripUndefined`.
- `./model` provides the `UserDocument` and `TwoFactorMethodRecord` types.
- `@types` provides the generated `User` contract type.
- The unit tests in `tests/unit/factories.test.ts` and `tests/unit/schema-contract.test.ts` exercise it, along with the integration tests `tests/integration/repository.test.ts` and `tests/integration/unverified.test.ts`, and `account/tests/integration/reap-unverified.test.ts`. The sibling `tests/factories.ts` is also related.

## Notes
- There is no `role` override. The user document holds no role, so a fixture that needs one must call `seedMembership` (in `access`'s `tests/factories.ts`) with the id this builder returns.
- Never hash the password in a fixture, because a hash written here would drift from the model's pre-save hook.
