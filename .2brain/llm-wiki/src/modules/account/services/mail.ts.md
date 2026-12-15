---
source: src/modules/account/services/mail.ts
generated_at: 2026-12-14T11:21:11.143740+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/services/mail.ts

## Purpose
This file is the account module's single entry point to `enqueueEmail`. It exists for layering, not logic. The layer rule allows `enqueueEmail` calls only in the service layer, and a lint ban covers controllers, repositories and models. It is a one-function file, so `src/modules/account/two-factor/methods/email.ts` (which is not a service) can import it without pulling in an unrelated service's surface. The copy layer (templates and translated strings) lives in `../emails.ts`, not here.

## Key elements
- `sendAccountMail(to, mail, options = {})` is the only export.
  - `to` is the recipient address.
  - `mail` is an `EmailContent` (template, subject, data) built by one of the builders in the copy layer (`../emails.ts`).
  - `options.urgent` sends the mail on the urgent queue.
  - It calls `enqueueEmail({ to, subject: mail.subject }, mail.template, mail.data, options)` and returns `Promise<void>`.
  - It never rejects, because `enqueueEmail` logs its own failures.

## Relationships
- **`src/infrastructure/adapters/mailer.ts`**: this is the only dependency. The file imports `enqueueEmail` and the `EmailContent` type from it and delegates everything to it.
- **Callers**: the neighboring files are `src/modules/account/services/account-deletion.ts`, `email-change.ts`, `export-job.ts`, `oauth.ts`, `password-reset-request.ts`, `password-reset.ts`, `password.ts`, `purge-deletions.ts`, `two-factor-outcomes.ts` and `verification.ts` (all in the same directory), plus `src/modules/account/services/index.ts` and `src/modules/account/two-factor/methods/email.ts`. They are the files tied to this one in the dependency graph. The code shown names `src/modules/account/two-factor/methods/email.ts` as a consumer. For the others, only the graph edge is visible here.

## Notes
- Mail is normal priority by default. `urgent` is meant for mail a person is actively waiting on: verification link, reset link, two-factor code, export-ready link and deletion link. These go on their own queue so ordinary mail never waits ahead of them.
- New account mail should go through this function. Calling `enqueueEmail` directly from controllers, repositories or models is blocked by lint.
- See `docs/understand/layers.md#layer-stack-inside-one-module` for the layer rule.
