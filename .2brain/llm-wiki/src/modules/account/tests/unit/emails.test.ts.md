---
source: src/modules/account/tests/unit/emails.test.ts
source_sha256: ef77a43e999cd381e32debab4619f9b3a1f542eaa0aa905a2deab7bd71431737
context_sha256: 7ae6cf7ef494935666732727e3fb526c14bfbff42b5a8e63cbe8dc0466e6b4e2
generated_at: 2026-12-14T11:39:18.671727+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/tests/unit/emails.test.ts

## Purpose
Unit tests for the account email builders in `@modules/account/emails`. The builders return plain data (`template`, `subject`, `data`) but fail silently when wrong. A wrong template, a bad link, a swapped token or an untranslated key doesn't throw. The tests therefore assert the built content itself, including that interpolation and translation ran.

## Key elements
- **`LINK_EMAILS`**: a table of the four link-carrying builders (`verifyRequestEmail`, `resetRequestEmail`, `setupRequestEmail`, `deletionScheduledEmail`). Each is paired with its expected template name and the `accountFrontendLink` kind (`verify`, `reset`, `setup`, `restore`).
- **`CONFIRM_EMAILS`**: a table of the four link-free builders (`resetConfirmEmail`, `accountDeletedEmail`, `accountRestoredEmail`, `exportFailedEmail`) with their templates.
- **`scheduledWithDate` / `restoredByStaff`**: adapters that pin the extra arguments (purge date, staff flag). This lets those builders fit the table signatures.
- **`copySlots`**: flattens `subject` and `data` into `[key, value]` pairs, leaving out `locale` and `linkUrl`. It is used to check that every slot has real copy.
- **Constants**: `NAME`, `TOKEN` and `PURGE_AT` (2026-11-05T00:00Z).
- **Test groups**:
  - Templates: each builder names the expected template, and all templates are distinct.
  - Action links: `linkUrl` equals `accountFrontendLink(kind, { locale, token })`. Each flow gets a different URL. The setup mail carries the Terms and privacy URLs (`/it/terms`, `/it/privacy`). The recipient's locale ends up in the link path.
  - Copy: no slot is empty or an echoed `account.email.*` i18n key. The name is interpolated into the greeting, with no leftover `{{`. The locale reaches both `data.locale` and the translation. The footer is shared across emails, except those that mention `NODE_SUPPORT_EMAIL`.
  - Scheduled deletion: the date, time and "UTC" are formatted per language (en and it), and a non-midnight time is shown.
  - Data export (`exportReadyEmail`): template `account.export-ready`, link equal to `accountExportLink(locale)` (path `/it/account-export`), expiry days in the copy, `Hello!` when the name is empty, and real copy in en and it.
  - Two-factor lock (`twoFactorLockedEmail`): template `account.two-factor-locked`, with real copy in en and it that names the minutes.

## Relationships
- `src/modules/account/emails.ts`: the code under test. It supplies the builders and `greetableName`. The visible part of the test also imports other builders that fall outside the excerpted tests.
- `src/modules/account/config.ts`: provides `accountFrontendLink`, `accountExportLink` and `accountTermsLink`. The tests use them as the oracle for expected URLs.
- `src/modules/users/index.ts`: provides `privacyFrontendLink`, which is compared with the setup mail's `privacyUrl`.
- `tests/support/environment.ts`: `setEnvironment` is imported through the `@tests/environment` alias.
- `src/modules/users/config.ts`: a graph neighbor, but no direct use is visible in the shown content.

## Notes
- Link tests deliberately check the whole URL against `accountFrontendLink`. The link helpers have their own suites (`config.test.ts`, `frontend-link.test.ts`), so this file only checks that the right kind, locale and token are passed through.
- `setupRequestEmail` uses its own `setup` kind. It spends the same `password`-type token as reset, but from the page that asks for the Terms tick.
- The footer test reads `process.env.NODE_SUPPORT_EMAIL` to identify the security notices that name support.
- Two test titles contain a straight `"` where an apostrophe was probably intended (`flow"s`, `recipient"s`). They are only titles.
