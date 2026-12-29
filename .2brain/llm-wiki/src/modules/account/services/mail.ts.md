---
source: src/modules/account/services/mail.ts
source_sha256: 595b95d0c8989f42aa54dcbe245ab80e3261a80b54a038abffc7df51a80da819
context_sha256: 1ff3b8bb60346161e842c4d8c27555eb6a4be10df34ece76ca14e12091ffc6c5
generated_at: 2026-12-29T06:22:34.186714+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/services/mail.ts

## Purpose
The account module's single entry point to `enqueueEmail`. It exists for layering, not logic: the layer rule keeps every `enqueueEmail` call in the service layer (linted out of controllers, repositories and models). It is deliberately a one-function file so that `two-factor/methods/email.ts`, which isn't a service, can use it without importing an unrelated service's surface.

## Key elements
- `sendAccountMail(to, mail, options = {})`: queues one of the module's own mails and returns `Promise<void>`.
  - `to`: the recipient address.
  - `mail`: an `EmailContent` (template, subject, data) built by one of the builders in `../emails.ts`.
  - `options.urgent`: sends on the separate urgent queue, which runs ahead of ordinary mail.
  - It calls `enqueueEmail({ to, subject: mail.subject }, mail.template, mail.data, options)`.

## Relationships
- **`src/infrastructure/adapters/mailer.ts`**: provides `enqueueEmail` and the `EmailContent` type. This file is a thin wrapper over them.
- **Callers**: the other account services in the neighbor list import it to send mail. They are `account-deletion`, `email-change-undo`, `email-change`, `export-job`, `oauth`, `password-reset-request`, `password-reset`, `password`, `purge-deletions`, `reap-unverified`, `two-factor-outcomes` and `verification`. `services/index.ts` is also a graph neighbor.
- **`two-factor/methods/email.ts`**: a non-service caller, and the reason this file is separate.
- **`../emails.ts`**: not a graph neighbor, but it is the copy layer (template and translated strings) that produces the `mail` argument. This file only sends it.

## Notes
- It never rejects, because `enqueueEmail` logs its own failure. Callers don't need to catch errors from it.
- Use `urgent` only for mail a person is waiting on at a screen. The documented cases are a verification link, a reset link (including after an undone email change), a two-factor code, the export-ready link and the deletion link. Everything else uses the normal queue.
- Don't call `enqueueEmail` directly outside the service layer. The layer rule is described in `docs/understand/layers.md#layer-stack-inside-one-module`.
