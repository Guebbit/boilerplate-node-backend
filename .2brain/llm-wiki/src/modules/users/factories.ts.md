---
source: src/modules/users/factories.ts
source_sha256: 3accf99854b8784a6f762d0488093f68470f312822e276a7d1bb7862dfe255d4
context_sha256: 7bcdbef3a2b6586d90ba348f601b38595a625d0bd0003ac8116c5a4ce8b36777
generated_at: 2026-12-14T12:18:22.814329+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/factories.ts

## Purpose
Test and seed fixture builder for user rows. It is used by the seed accounts in `scenarios/users.ts` and by any test that needs a person. It sets only a few fields (username, email, password) and leaves `locale`, `active` and `verifiedAt` to the schema defaults in `./model`. A seeded row therefore reflects what the schema really does, not a factory's guess.

## Key elements
- **`PLAIN_PASSWORD`** (`'Fx7$qLwZ9m!'`): the default password for every fixture. It is exported so login tests can type the same string the builder wrote. It satisfies the real signup policy (`CreateUserBody.shape.password`). It is deliberately not in `src/modules/account/rules.breached-passwords.txt`, which does list `Password1!`.
- **`UserOverrides`**: the type of what a caller may pin. It is built from `OverridesFor<User>`, with `verifiedAt`, `analyticsConsentAt`, `purgeAt` and `role` omitted. It then adds these fields:
  - `deletedBy` (`'reaper' | 'owner'`)
  - `purgeAt`
  - plaintext `password`
  - `twoFactorMethods`
  - `authenticatorEnabledAt`
  - `twoFactorBackupCodes`
  - `twoFactorBackupCodeSalt`
  - `verifiedAt` and `analyticsConsentAt`, both widened to `Date | string`
- **`UserFixture`**: `Partial<UserDocument>` with a required `_id`. It is ready for `userRepository.create`.
- **`makeUser(overrides?)`**: builds a fixture in this order:
  - It spreads `identityOf({ id, createdAt, updatedAt })`.
  - It sets the defaults `username: 'testuser'`, `email: 'user@example.com'` and `password: PLAIN_PASSWORD`.
  - It spreads the remaining fields through `stripUndefined`, converting `deletedAt`, `twoFactorEnabledAt`, `verifiedAt`, `analyticsConsentAt` and `termsAcceptedAt` with `toDate`.

## Relationships
- `src/infrastructure/persistence/factories.ts` (imported as `@infrastructure/persistence/factories`) supplies `identityOf`, `toDate` and the `OverridesFor` type.
- `src/infrastructure/object-guards.ts` (imported as `@infrastructure/object-guards`) supplies `stripUndefined`, so unset overrides do not mask schema defaults.
- `src/modules/users/model.ts` (imported as `./model`) supplies the `UserDocument` and `TwoFactorMethodRecord` types. It also owns the schema defaults and the pre-save hook that hashes passwords.
- `src/types/index.ts` (imported as `@types`) supplies the generated `User` contract that `UserOverrides` derives from.
- `scenarios/users.ts` uses it to build the seed accounts, according to the module docblock.
- The neighbouring test files (`src/modules/users/tests/factories.ts`, `src/modules/users/tests/unit/factories.test.ts`, `src/modules/users/tests/unit/schema-contract.test.ts`, `src/modules/users/tests/integration/repository.test.ts`) are related through the dependency graph. The file content does not show how each one uses it.

## Notes
- The password stays plaintext in the fixture. The model's pre-save hook hashes it on the way into Mongo, so hashing in a fixture would drift from that hook.
- There is no `role` override. The user document holds no role, only a membership does. A fixture that needs a role must call `assignRole` or `assignDefaultRole` (`@modules/access`) separately, using the id the builder returns.
- `purgeAt`, `authenticatorEnabledAt` and `deletedBy` are never sent on the wire.
- `deletedBy` records who locked the account when it was not an admin. With `owner`, `purgeAt` says when the erasure falls due.
