---
source: src/modules/account/emails.ts
source_sha256: 4dac9210be9458900880cbc110af98956f3a0af8248ab477845471a81453ad0b
context_sha256: e581ded6831dc7426107a813471bf6e578430eb3ef571580b1140a6811767a61
generated_at: 2026-12-24T23:55:43.978946+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/emails.ts

## Purpose
Holds the copy for every email the account module sends, resolved into finished strings. Templates only interpolate and never translate. Emails render later in `src/infrastructure/adapters/email.worker.ts`, where no request or locale store exists. For that reason each builder takes the recipient's `locale` as an explicit argument, binds its own translator to it, and returns a complete `EmailContent` (template name, subject and render data).

## Key elements
- `greetableName(user, address)` returns `user.username` only if the user has `verifiedAt` and `address` matches `user.email` after normalization. Otherwise it returns `''`. This keeps user-chosen display names out of mail sent to unverified addresses.
- `accountMail({...})` is private and builds the frame shared by all mails:
  - It sets the `template` (typed `account.${string}`), the `subject` and `pageMetaTitle`, the greeting, and the footer.
  - Copy keys are derived as `account.email.<flow>.*`.
  - It spreads the flow's own `body(t)` slots into `data`.
  - With `security: true`, the footer names the support address from `supportEmail()`. Otherwise it uses `email.footer`.
- `greetingFor` is private. It returns the "anonymous" greeting when the name is empty, and the keyed greeting otherwise.
- Builders, each returning `EmailContent`:
  - `verifyRequestEmail(locale, name, token, kind)`: the verification link. `kind` is `'verify'` (the default) or `'email-change'`.
  - `emailChangeNoticeEmail(locale, name, newEmail, undoToken)`: a security notice to the old address, carrying an undo link.
  - `resetRequestEmail(locale, name, token)`: the password-reset link.
  - `setupRequestEmail(locale, name, token)`: account setup for admin-created accounts. It also links the Terms and the privacy notice.
  - `twoFactorCodeEmail(locale, name, code, minutes)`: a login code with no link.
  - `reauthCodeEmail(locale, name, code, minutes)`: a step-up code for accounts without a password.
  - `twoFactorChangedEmail(locale, name, change, method)`: a security notice that a factor changed.
- Types:
  - `TwoFactorChange` is `'enrolled' | 'removed' | 'disabled' | 'codes-regenerated'`.
  - `BackupCodeUse` is `'sign-in' | 'recheck'`. It is used by the backup-code-use notice builder (`twoFactorBackupCodeUsedEmail`), which starts at the end of the visible content.

## Relationships
- `@infrastructure/adapters/config`: `supportEmail()` supplies the footer address for security mails.
- `@infrastructure/adapters/mailer`: provides the `EmailContent` type that every builder returns.
- `@infrastructure/i18n` (`index`, plus the catalog and context modules behind it): `translator(locale)` binds translations to a locale. `getDefaultLocale` and `longUtcDateTime` are also imported from it.
- `./config`: `accountFrontendLink`, `accountExportLink`, `accountTermsLink` and the `AccountLinkKind` type build the URLs placed in the mails.
- `@modules/users`: `privacyFrontendLink` supplies the privacy-notice URL in the setup mail.
- `@infrastructure/persistence/normalize-email`: `normalizeEmail` is used for the address comparison in `greetableName`.
- Services in `account/services/` (`email-change`, `password-reset-request`, `account-deletion`, `export`, `export-job`, `oauth`) are the likely callers of these builders. The visible code shows only a doc reference to `requestAccountSetup` in `password-reset-request.ts`.

## Notes
- The `template` name is passed as a literal and is a published identifier shared with a twin repository, and cross-cutting sweeps read it from the source text. The `readonly` modifier on `template` in the parameter type is there so sweeps that read lines starting `template:` don't pick up the type.
- Code mails (`twoFactorCodeEmail`, `reauthCodeEmail`) deliberately include no `linkUrl`. A mail that has both a code and a button teaches recipients to click, which a phishing page can exploit.
- `emailChangeNoticeEmail` goes out when the change is requested, not when it completes. Its undo link is valid for 7 days, per the doc comment.
- `twoFactorChangedEmail` selects its body copy through the key `body-${change}`. Its doc comment says it carries no link that acts.
- `greetableName` should be applied at the send site, so templates never need to check whether a name is safe to print.
