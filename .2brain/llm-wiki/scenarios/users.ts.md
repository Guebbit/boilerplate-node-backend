---
source: scenarios/users.ts
source_sha256: f262b6545c699a3fdc232b9bfd6347fee741e0561a8574b9cf0b1aadd84dee8a
context_sha256: 9dcf0c8da8a71e0e5e2b7ada646c74dd64d154ad0d8738e5b29757453165fe1a
generated_at: 2026-12-14T09:55:18.821552+00:00
model: claude-code:claude-sonnet-5-5
---

# scenarios/users.ts

## Purpose

Seeds the `users` collection of the demo dataset. It builds the named persona accounts (every entry in `personas.generated.yaml`: root, customer, the newer tenant roles, staff) plus ten filler customers so lists have more than one row. Ids and credentials for the named accounts come from `@scenarios/accounts`. The filler customers have no login promise and use `makeUser`'s default password.

## Key elements

- `SEED_CUSTOMER_IDS`: exported map of ten customer names (amelia … isla) to deterministic ids. These are `67f0c2` plus a hex-padded index, never `new Types.ObjectId()`, so reseeding stays idempotent.
- `seedNamedUsersCollection()`: exported. Seeds only the named persona accounts through `insertIfAbsent(userRepository, …)`. This is `blank`'s contribution.
- `moduleFixture`: exported `{ seed: seedUsersCollection }`, the entry in the `shop` fixture table. `seedUsersCollection` (not exported) seeds the named accounts and the filler customers.
- `userOf(name)`: internal. Builds a `makeUser` row from a persona's `username` and `state` flags, with ids and credentials from `SEED_IDS` and `seedCredentials`.
  - Every account gets accepted Terms (`termsAcceptedAt`, `termsVersion()`).
  - `verified` sets `verifiedAt`.
  - `active: false` sets `active: false`.
  - A non-null `pendingEmail` is carried over.
  - `analyticsConsent` sets the flag and its date.
  - `authenticator` applies `armedAuthenticator`.
  - `twoFactor` applies `emailTwoFactor`.
- `armedAuthenticator(userId)`: a TOTP method entry that uses the account id as the entry id. It encrypts the shared `SEED_STAFF_TOTP_SECRET` bound to that id, so the row is reproducible.
- `emailTwoFactor()`: email 2FA plus hashed `SEED_TWO_FACTOR_BACKUP_CODES`. The salt is generated once per process (`twoFactorBackupCodeSalt`).
- `namedUsers` / `customerUsers` / `userFixtures`: the built rows. Customers are verified, active accounts with alternating analytics consent, created from `CUSTOMER_NAMES` and `SEED_CUSTOMER_EMAILS` (`<username>@example.com`).

## Relationships

- `scenarios/accounts.ts`: supplies `SEED_IDS`, `seedCredentials`, `SEED_TWO_FACTOR_BACKUP_CODES` and `SEED_STAFF_TOTP_SECRET`. Other seed files rely on these same ids.
- `scenarios/personas-schema.ts`: supplies `personas`, `PERSONA_NAMES` and the `PersonaName` type, which drive `namedUsers`.
- `scenarios/seed.ts`: supplies `insertIfAbsent` and the `SeedOutcome` type.
- `scenarios/blank.ts`: its `seedBlank` calls `seedNamedUsersCollection`.
- `src/modules/users/factories.ts`: `makeUser` and the `UserOverrides` type.
- `src/modules/users/repository.ts`: `userRepository`, the write target.
- `src/modules/account/two-factor/backup-codes.ts` and `totp.ts`: `generateBackupCodeSalt`, `hashBackupCodes` and `encryptTotpSecret`.
- `src/modules/account/consent-record.ts`: `termsVersion()`.

## Notes

- Rows are written directly to the collection, because states like 2FA or an unverified email can't be reached through the API without mail or codes the seeder doesn't read.
- Filler customers hold no role, since a customer is computed from `verifiedAt` rather than granted.
- No filler customer is seeded banned. A ban is meant to go through `PATCH /users/{id}`, so the audit trail records it.
- Re-seeding is idempotent through `insertIfAbsent`.
- `moduleFixture` is picked up by `npm run regenerate` into `scenarios/module-fixtures.ts`, so deleting this file removes its entry.
- The backup-code salt is random per process. The codes themselves are fixed.
- The `Date` values (`verifiedAt`, consent dates, `enrolledAt`) use `new Date()` at module load.
