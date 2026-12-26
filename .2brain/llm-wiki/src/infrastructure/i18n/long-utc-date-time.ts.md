---
source: src/infrastructure/i18n/long-utc-date-time.ts
source_sha256: ba5da75bb5e3fc4df72f52daf65edc8307cfbcf2239dd7a57981dc45e5b6e83b
context_sha256: de622d0427eedd687a869a7eddca4ba5ff3b8e34369372e06549d237b7c39808
generated_at: 2026-12-24T23:45:07.296951+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/i18n/long-utc-date-time.ts

## Purpose
Provides a single date-time formatter for all outgoing mails, so a date never appears in the server's local zone in one mail and in UTC in another. It prints a moment as date, time and an explicit UTC label. The time is included because expiry and purge dates usually fall at a specific minute, and a bare date would read as later than the real end.

## Key elements
- `longUtcDateTime(locale, date)`: returns a string built with `Intl.DateTimeFormat`.
  - `locale` is the recipient's language.
  - `date` is the instant to print.
  - Options: numeric year, long month name, numeric day, 2-digit hour and minute, `hourCycle: 'h23'`, `timeZone: 'UTC'`, `timeZoneName: 'short'`.

## Relationships
The file imports nothing. Its neighbors are:
- `src/infrastructure/i18n/index.ts`: sits in the same i18n folder, which is the likely route for exposing the helper.
- `src/modules/account/emails.ts`, `src/modules/api-keys/services/api-keys.ts` and `src/modules/personal-tokens/services/personal-tokens.ts`: modules that send mails with dates. These are the consumers the shared formatter is meant for.

## Notes
- The fields are listed one by one because `dateStyle` can't be combined with `timeZoneName`.
- `hourCycle: 'h23'` makes midnight print as "00:00" instead of "12:00 AM".
- `timeZone: 'UTC'` is fixed. The zone is named in the output because core modules have no shop zone, and a date with no zone would read as the server's.
- The exact output text depends on the locale and the runtime's ICU data.
