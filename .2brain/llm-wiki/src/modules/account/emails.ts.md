---
source: src/modules/account/emails.ts
source_sha256: 017ad84d3b54040dfd76461feef864b117de9771dd608f4bad39f312ef7be752
context_sha256: f3e82601f13218a09f41bd4ecd449facde3ff23a693235369e1ec063c62f9530
generated_at: 2026-12-29T06:18:02.563715+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/emails.ts

## Purpose
Builds the content of every email the account module sends, as finished strings. Templates only interpolate and never translate. Emails render later in a worker with no request or locale store, so each builder takes the recipient's locale explicitly. It binds its own translator and returns a complete `EmailContent` (template, subject and render data).

## Key elements
- `greetableName(user, address)`: returns `user.username` only if the user is verified and `address` matches `user.email` after normalization. Otherwise it returns `''`. This keeps user-chosen display names out of mail sent to unproven addresses.
- `accountMail(...)` (private): the shared frame for all account mails. From a `template` of the form `account.<flow>` it derives the `account.email.<flow>.*` copy keys. It fills in `subject`, `pageMetaTitle`, `greeting` and `footer`, and merges in the flow's `body(t)` slots. With `security: true` the footer names the support address from `supportEmail()`. Otherwise it uses the generic `email.footer`.
- `greetingFor` (private): prints the name, or the "greeting-anonymous" copy when the name is empty.
- `UnverifiedDeadline` (interface): `{ lockAt, eraseAt }`.
- `verifyRequestEmail(locale, name, token, kind, deadline?)`: the confirmation-link email. `kind` is `'verify'` (default) or `'email-change'` and picks the frontend page. If a deadline is given, it adds the lock and erase dates, using the `deadline-no-lock` copy when `eraseAt <= lockAt`.
- `unverifiedReminderEmail(locale, token, kind, lockAt, eraseAt, now)`: the reminder for never-confirmed accounts. It states the days left (at least 1, via `Intl.RelativeTimeFormat` with `numeric: 'always'`), both dates and a new link. It is anonymous and uses `security: true`.
- `emailChangeNoticeEmail(locale, name, newEmail, undoToken?)`: the notice to the old address when a change is requested. With a token it includes an `email-undo` link. Without one (an unproven address) it uses the `body-unproven` copy and has no link.
- `EmailUndoFacts` (interface) and `emailChangeUndoneEmail(locale, name, token, facts)`: the mail sent to the restored address after an email-change undo. It has a link to set a new password and one line per fact (password cancelled, providers removed, authenticator app removed or kept, emailed codes kept, and so on). Provider names are capitalized by the private `providerNames`.
- The file continues beyond what is shown here, so further builders likely exist (not documented here).

## Relationships
- `./config`: supplies `accountFrontendLink`, `accountExportLink`, `accountTermsLink` and `AccountLinkKind`. These build the links in the mails.
- `@infrastructure/adapters/config`: `supportEmail()` for security-notice footers.
- `@infrastructure/adapters/mailer`: defines the `EmailContent` type that every builder returns.
- `@infrastructure/i18n`: provides `translator`, `longUtcDateTime` and `getDefaultLocale`.
- `@domain-primitives/time`: `DAY_MS`, used to count the days left in the reminder.
- `@infrastructure/persistence/normalize-email`: `normalizeEmail`, used in `greetableName`.
- `@modules/users`: `privacyFrontendLink`.
- The graph also lists the account services `email-change`, `email-change-undo`, `account-deletion`, `export` and `export-job`, plus `account/index.ts`. These are neighbors in the dependency graph. The visible portion does not show how they use this file.
- The module docs say the builders are rendered later by `adapters/email.worker.ts`.

## Notes
- Always pass `name` through `greetableName` at the send site. A name must never be printed for an unverified mailbox.
- `template` is passed as a literal string and declared `readonly`, because cross-cutting sweeps read `template:` lines as published names.
- The `template` name also determines the `account.email.<flow>.*` translation keys.
- `emailChangeUndoneEmail` is deliberately separate from the password-reset mail. Ignoring the reset mail would leave the account with no password.
