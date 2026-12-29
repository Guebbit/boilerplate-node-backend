---
source: src/modules/users/services/export-profile.ts
source_sha256: 0c5f47d993a28e448d7bdd3b7dcfee037950fce2619cd5ecacfb6c6aec22c40b
context_sha256: 5ff39dba42b25848aa555b7747513658c472135ef26b449e960cb7dd864967e2
generated_at: 2026-12-29T06:36:43.139999+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/services/export-profile.ts

## Purpose
Builds the `profile` section of the personal-data export (GDPR Art. 15 copy). It returns the account as its holder sees it on the account page, plus the date an owner-scheduled deletion falls due and the previous email address while one is stored.

## Key elements
- `exportProfile(userId)`: the only export. It returns `Promise<AccountExportProfile | null>`.
  - It loads the user with `userRepository.findByIdWithEmailsInFlight`.
  - It returns `null` when the row is gone. The doc comment says `account` then answers 404.
  - Otherwise it builds the profile with `presentAccount(document, null)`.
  - It adds `purgeAt` (as an ISO string) only when the document has one.
  - It adds `previousEmail` only when the document has one.
  - It throws an `Error` if the document has a stored `phone` but the presented profile has none.

## Relationships
- `../repository` (`repository.ts`): `userRepository.findByIdWithEmailsInFlight` supplies the user document.
- `../presenter` (`presenter.ts`): `presentAccount` turns the document into the account-page view that forms the base of the profile.
- `@types` (`src/types/index.ts`): provides the `AccountExportProfile` return type.
- `module.ts` is a graph neighbor, but this file does not import it.

## Notes
- The export is deliberately strict. `presentAccount` leaves out a phone that cannot be read, and this function treats "stored phone but none shown" as a failure. The whole export then fails instead of silently omitting data. The doc comment says this failure alerts staff (`account.export_failed`).
- The thrown error means "an account holds a phone no ring key can read".
- `purgeAt` and `previousEmail` are omitted from the result, not set to `null` or `undefined`, when absent.
