---
source: src/modules/account/tests/unit/emails.test.ts
source_sha256: 97ba6490daca9caa07f046441d6fb182f6aa5698c34d9089166d0951f59319d6
context_sha256: 7ae6cf7ef494935666732727e3fb526c14bfbff42b5a8e63cbe8dc0466e6b4e2
generated_at: 2026-12-25T00:12:42.656197+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/tests/unit/emails.test.ts

## Purpose
Unit tests for the account email builders in `@modules/account/emails`. The builders return plain data (`template`, `subject`, `data`), and mistakes in them don't throw. A wrong template, a wrong link or a swapped token just produces the wrong email. The tests therefore assert the built content itself: template names, link URLs, resolved copy and interpolation.

## Key elements
- **Fixtures**: `NAME`, `TOKEN` and `PURGE_AT` (2026-11-05T00:00:00Z).
- **Adapters**:
  - `scheduledWithDate` pins the due date of `deletionScheduledEmail` so it has the same shape as the other link builders.
  - `restoredByStaff` calls `accountRestoredEmail` with the staff flag set to `true`.
- **`LINK_EMAILS`**: a table of `[name, builder, template, linkKind]` for four emails:
  - `verifyRequestEmail` (kind `verify`)
  - `resetRequestEmail` (kind `reset`)
  - `setupRequestEmail` (kind `setup`)
  - `deletionScheduledEmail` (kind `restore`)
- **`CONFIRM_EMAILS`**: a table of `[name, builder, template]` for the link-free emails: `resetConfirmEmail`, `accountDeletedEmail`, `accountRestoredEmail` and `exportFailedEmail`.
- **`copySlots`**: flattens `subject` and `data` into `[key, value]` pairs, excluding `locale` and `linkUrl`.
- **Test groups** (`describe` blocks):
  - **Templates**: each builder names its expected template, and all templates are distinct.
  - **Action links**: `data.linkUrl` equals `accountFrontendLink(kind, { locale, token })`. Tokens go to distinct flows. The setup mail carries the Terms link and the privacy link (`/it/terms`, `/it/privacy`). The locale appears in the link path.
  - **Copy**:
    - Every slot is a non-empty string that isn't an echoed `account.email.*` i18n key.
    - The name is interpolated into the greeting.
    - The locale reaches both `data.locale` and the translation (the Italian subject differs from the English one).
    - Footers are shared, except the security notices that include `NODE_SUPPORT_EMAIL`.
  - **Scheduled deletion**: the intro states the date and time in UTC, localised for `en` and `it`, and shows non-midnight times.
  - **Data export**: `exportReadyEmail` uses the `account.export-ready` template. Its link equals `accountExportLink(locale)` and resolves to `/it/account-export`. The expiry text contains the day count. The greeting is `Hello!` when the name is empty.
  - **Two-factor lock notice**: `twoFactorLockedEmail` uses the `account.two-factor-locked` template and resolves real copy in `en` and `it`. The visible part of the file ends partway through this block.

## Relationships
- **`src/modules/account/emails.ts`**: the module under test. The file imports all the builders and `greetableName` from it.
- **`src/modules/account/config.ts`**: provides `accountFrontendLink`, `accountExportLink` and `accountTermsLink`. The tests use them to compute the expected URLs.
- **`src/modules/users/index.ts`**: provides `privacyFrontendLink`, the expected privacy URL in the setup mail. `src/modules/users/config.ts` is a graph neighbor, but this file doesn't import it directly.
- **`tests/support/environment.ts`**: the test imports `setEnvironment` from `@tests/environment`. The visible part of the file doesn't call it.

## Notes
- The footer test reads `process.env.NODE_SUPPORT_EMAIL` and treats footers containing it as security notices. Those are excluded from the "one shared footer" check.
- The "distinct template" check compares only the `LINK_EMAILS` and `CONFIRM_EMAILS` sets.
- Link-builder correctness is tested here only as delegation. The link helpers have their own suites: `src/modules/account/tests/unit/config.test.ts` and `tests/unit/infrastructure/http/frontend-link.test.ts`.
- `setupRequestEmail` has its own `setup` link kind, even though it spends the same password-type token as the reset flow.
