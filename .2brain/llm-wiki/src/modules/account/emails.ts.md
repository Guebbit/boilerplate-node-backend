---
source: src/modules/account/emails.ts
source_sha256: 763948077fac32a7b7ff211e6e894b7b89b3fed5a99e4f18272512a159a2e90e
context_sha256: 31ad8ace284ea2bb7d41bd53d9d5c967fcbabbc20f38df75bb175838ef0e7025
generated_at: 2026-12-14T11:13:53.806931+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/emails.ts

## Purpose
Holds the copy for every email the account module sends, resolved into finished strings. Templates only interpolate and never translate. Emails render later in `src/infrastructure/adapters/email.worker.ts`, where no request or locale store exists, so each builder takes the recipient's `locale` explicitly. It binds its own translator to that locale and returns a complete `EmailContent` (template name, subject and render data).

## Key elements
- `greetableName(user, address)`: returns `user.username` only when the user has `verifiedAt` set and `address` matches `user.email` after normalization. Otherwise it returns `''`. This keeps attacker-chosen display names out of mail sent to unverified addresses.
- `greetingFor` (private): returns the "greeting-anonymous" copy when the name is empty, and the template's own `...greeting` key otherwise.
- `accountMail` (private): the shared frame. It takes `template` (`account.<flow>`), `locale`, `name`, a `body(t)` callback and an optional `security` flag. It derives the copy key prefix `account.email.<flow>`, then builds the subject, `pageMetaTitle`, greeting and footer. With `security: true` the footer names the support address from `supportEmail()`. Otherwise it uses the generic `email.footer`.
- `verifyRequestEmail(locale, name, token, kind)`: the verification link. `kind` is `'verify'` (default) or `'email-change'` and picks which frontend page the link opens.
- `emailChangeNoticeEmail(locale, name, newEmail, undoToken)`: a security notice to the OLD address, sent when a change is requested. It carries an undo link (`email-undo`).
- `resetRequestEmail(locale, name, token)`: the password-reset link.
- `setupRequestEmail(locale, name, token)`: account setup for admin-created accounts. It uses the same link and token as reset but different copy. It also links the Terms (`accountTermsLink`) and the privacy notice (`privacyFrontendLink`).
- `twoFactorCodeEmail(locale, name, code, minutes)`: the 2FA login code. It has no link.
- `reauthCodeEmail(locale, name, code, minutes)`: the step-up code for accounts without a password. It has its own template name.
- `TwoFactorChange` type and `twoFactorChangedEmail(locale, name, change, method)`: a security notice for 2FA changes (`enrolled`, `removed`, `disabled`, `codes-regenerated`). It has no link that acts.
- `BackupCodeUse` type (`'sign-in' | 'recheck'`), used by a backup-code-use notice builder (`twoFactorBackupCodeUsedEmail`). That builder's body is not visible in the provided content.

## Relationships
- `src/infrastructure/adapters/mailer.ts`: supplies the `EmailContent` type that every builder returns.
- `src/infrastructure/adapters/config.ts`: `supportEmail()` supplies the footer address for security mails.
- `src/infrastructure/i18n/index.ts`: `translator(locale)` and `getDefaultLocale` are imported from here.
- `src/infrastructure/persistence/normalize-email.ts`: `normalizeEmail` is used by `greetableName` to compare addresses.
- `src/modules/account/config.ts`: `accountFrontendLink`, `accountTermsLink` and the `AccountLinkKind` type build the links. `accountExportLink` is also imported from here.
- `@modules/users`: `privacyFrontendLink` is used in the setup email.
- Callers in `src/modules/account/services/*` (such as `email-change.ts`, `password-reset-request.ts` and `password-reset.ts`) are presumably the senders of these builders. The visible code does not show those calls.

## Notes
- Each builder passes its `template` as a literal string. The `template` property is `readonly`, and its name is shared with a twin repository. The comments say cross-cutting sweeps read every `template:` line as a published name, so keep that form.
- Code mails (`twoFactorCodeEmail`, `reauthCodeEmail`) deliberately contain no `linkUrl`. Mixing a code with a button would teach recipients to click, which is the reflex phishing pages rely on.
- Callers should pass `greetableName(...)` as `name`, so templates never have to enforce the verified-address rule themselves.
- The `minutes` argument keeps the email copy and server-side expiry in agreement.
