---
source: src/infrastructure/i18n/long-utc-date-time.ts
source_sha256: ba5da75bb5e3fc4df72f52daf65edc8307cfbcf2239dd7a57981dc45e5b6e83b
context_sha256: 05ff3c9fda840819c103be435387291e65b0eeb2057e1648f3dbe0577915c746
generated_at: 2026-12-29T06:08:39.112374+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/i18n/long-utc-date-time.ts

## Purpose
Provides a single formatter for printing a moment in emails, so a date reads the same in every module's mail instead of appearing in the server's zone in one and in UTC in another. It prints date, time and the UTC zone name, because an expiry or purge date is usually a specific minute and a bare date would read as later than the real end.

## Key elements
- `longUtcDateTime(locale, date)` returns a string built with `Intl.DateTimeFormat`.
  - `locale` is the recipient's language.
  - `date` is the instant to print.
  - Output fields: numeric year, long month, numeric day, 2-digit hour and minute, and the short zone name.
  - The zone is forced to `UTC`.
  - The clock is 24-hour (`hourCycle: 'h23'`), so midnight prints as "00:00" and not "12:00 AM".

## Relationships
The neighbor files are the account email, email-change, API-key and personal-token modules plus two account integration tests. The file's own header says it is meant to serve every module's mail. Its neighbors include `src/infrastructure/i18n/index.ts`, `src/modules/account/emails.ts`, `src/modules/account/services/email-change.ts`, `src/modules/api-keys/services/api-keys.ts` and `src/modules/personal-tokens/services/personal-tokens.ts`. The two account integration tests, `email-change-freeze.test.ts` and `undo-reclaims-the-account.test.ts`, are also linked to it. The file content itself does not show how each neighbor calls it.

## Notes
- The fields are listed one by one because `dateStyle` can't be combined with `timeZoneName`.
- UTC is used because core modules have no shop zone, and a date with no zone would be read as the server's.
