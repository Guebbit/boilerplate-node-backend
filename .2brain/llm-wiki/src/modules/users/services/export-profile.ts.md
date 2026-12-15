---
source: src/modules/users/services/export-profile.ts
source_sha256: 5fd3931385afd3e3ad33cb8f982a829ac5f94874360dc223dd5155b543ab863e
context_sha256: 86f549f8660d2b6e6b89bbaa5b2b2436f1a1639f9549a3a9550b40aa75a8eefa
generated_at: 2026-12-14T12:22:32.910824+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/services/export-profile.ts

## Purpose
Builds the `profile` section of the personal-data export (GDPR Art. 15). It returns the account as its holder sees it on the account page, plus the date an owner-scheduled deletion falls due. It is stricter than the account pages: if a stored phone can't be read, the whole export fails instead of coming out incomplete.

## Key elements
- `exportProfile(userId)`: the only export. It returns `Promise<AccountExportProfile | null>`.
  - It loads the account with `findByIdWithPendingEmail`. If the row is gone, it returns `null`, and the `account` caller then answers 404.
  - Otherwise it runs `presentAccount(document, null)` and spreads the result.
  - If `document.purgeAt` is set, it adds `purgeAt` as an ISO string.
  - If `document.phone` is stored but the presented profile has no phone, it throws an `Error`. This is the case where no ring key can read the phone. Per the doc comment, the failure alerts staff (`account.export_failed`).

## Relationships
- `../presenter`: `presentAccount` produces the base profile. It leaves out an unreadable phone, and `exportProfile` uses that gap to detect the unreadable-phone case.
- `./lookups`: `findByIdWithPendingEmail` fetches the account document.
- `@types` (`src/types/index.ts`): supplies the `AccountExportProfile` return type.
- `src/modules/users/module.ts`: no interaction is visible in this file.

## Notes
- The phone check depends on `presentAccount` omitting the phone on failure. If the presenter's behavior changes, the check no longer works.
- `purgeAt` is only included when a deletion is scheduled. Otherwise the key is absent, not `null`.
