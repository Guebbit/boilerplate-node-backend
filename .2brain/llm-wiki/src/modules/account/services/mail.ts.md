---
source: src/modules/account/services/mail.ts
source_sha256: dcefb183fec2e2cfecb055111982118df43f56271b8e320fc19025aa81de7125
context_sha256: a82e9ebc963aeb8b762e18a5fe6eb024b497044856888cf2a51c54c79be25035
generated_at: 2026-12-19T06:18:26.301896+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/services/mail.ts

## Purpose
The single service-layer entry point onto `enqueueEmail` for the account module's mail. The layer rule keeps every `enqueueEmail` call in the service layer (lint-banned in controllers, repositories and models). The file is deliberately a one-function module rather than part of an existing service, so that `src/modules/account/two-factor/methods/email.ts`, which isn't a service, can use it without importing an unrelated service's surface. Template and translated strings live in `src/modules/account/emails.ts`, not here.

## Key elements
- `sendAccountMail(to, mail, options?)`: queues one email.
  - `to` is the recipient address.
  - `mail` is an `EmailContent` (template, subject, data) from one of `src/modules/account/emails.ts`'s builders.
  - `options.urgent` sends on the urgent queue. It defaults to normal.
  - It calls `enqueueEmail({ to, subject: mail.subject }, mail.template, mail.data, options)` and returns `Promise<void>`.
  - It never rejects, because `enqueueEmail` logs its own failures.

## Relationships
- **`src/infrastructure/adapters/mailer.ts`**: provides `enqueueEmail` and the `EmailContent` type, which this file wraps.
- **`src/modules/account/two-factor/methods/email.ts`**: a named consumer, and the reason the file is standalone.
- **Sibling services** (`account-deletion`, `email-change`, `export-job`, `oauth`, `password-reset-request`, `password-reset`, `password`, `purge-deletions`, `two-factor-outcomes`, `verification`) sit next to it in the services directory and are its neighbors in the dependency graph. The doc comment names the urgent mail types: verification link, reset link, two-factor code, export-ready link and deletion link.
- **`index.ts`** is in the same services directory and is a graph neighbor.

## Notes
- Use `urgent: true` only for mail a person is actively waiting on. Urgent mail has its own queue so ordinary mail never delays it.
- Callers should build the content with `src/modules/account/emails.ts` and not assemble templates here.
- See `docs/understand/layers.md#layer-stack-inside-one-module` for the layer rule.
