---
source: src/infrastructure/adapters/mailer.ts
source_sha256: a7ae80fe4f2da8a791f7eed36d8b50b20be060490080803ba6fbdca3a85560fe
context_sha256: 18c22246848c3904ce45d56daf3fd0afbf6b4375671f0f1d8d698ff7c2a8e3a5
generated_at: 2026-12-14T10:34:39.950282+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/adapters/mailer.ts

## Purpose
The mail adapter: it renders EJS email templates and delivers them through the configured named transport. It can do this inline or through the job queue. Controllers and services call it so that a slow SMTP server doesn't stretch out request latency.

## Key elements
- **`sendTemplatedEmail(request, templateName, data)`**: Sends synchronously inside an `email.send` OTel span.
  - It resolves the transport from `NODE_MAIL_TRANSPORT` via `resolveMailTransport`, inside a promise chain so an unknown transport name becomes a rejection.
  - It calls `transport.send({ request, templateName, data, render })`.
  - It logs `Message sent.` with the `messageId` when the transport returns an info object.
  - It has no `.catch()`, so errors propagate to `withSpan` and the caller or queue worker.
  - Span attributes are `messaging.system` and `email.template`. The recipient is deliberately never recorded.
- **`enqueueEmail(request, templateName, data, { urgent })`**: The function controllers should call.
  - It uses `dispatchJob<EmailJobPayload>` to put the job on `EMAIL_QUEUE`, or on `EMAIL_URGENT_QUEUE` when `urgent` is set.
  - If the outcome is `inline` (no broker configured), it calls `sendTemplatedEmail`.
  - Otherwise it logs at debug level that the job was held or queued.
  - It never rejects: failures are logged and resolved, so callers can fire and forget.
  - The queue carries the template name and data, not rendered HTML.
- **`renderMessage`** (internal): Builds the nodemailer `SendMailOptions` with `ejs.renderFile(templateFile(name), { ...data }, { root: process.cwd() })`.
  - The message is built from named fields only, never by spreading the job's request. A forged job therefore can't inject `cc`, `bcc`, `headers`, `envelope` and so on.
  - `from` is always `mailConfig().NODE_SMTP_SENDER`.
  - `replyTo` defaults to `supportEmail()`. `noReplyTo` suppresses it.
  - `messageId`, `inReplyTo` and `references` are passed through when set.
  - `html` is `request.html` if the producer supplied it, otherwise the rendered template.
- **`EmailContent`** (interface): The `{ template, subject, data }` shape that a module's `emails.ts` returns and a controller passes to `enqueueEmail`. `template` is `<module>.<template>` with no extension.
- **Re-exports** from `template-registry`: `registerTemplateDirectories`, `templateFile`, `registeredTemplateNames`.

## Relationships
- **`src/infrastructure/adapters/template-registry.ts`**: Supplies `templateFile`, which `renderMessage` uses, and the re-exported registration helpers. It is kept as a leaf module with no `ejs` or `nodemailer` import.
- **`src/infrastructure/adapters/mail-transports.ts`**: `resolveMailTransport` picks the transport that does the actual sending.
- **`src/infrastructure/adapters/job-dispatch.ts`** and **`src/infrastructure/adapters/queue.ts`**: `dispatchJob` decides between inline, held and queued. `EMAIL_QUEUE` and `EMAIL_URGENT_QUEUE` are defined in `queue.ts`.
- **`src/infrastructure/adapters/email.worker.ts`**: It is the queue consumer for these jobs, per the file's comments. The queue names live in the adapter so producer and consumer agree on them without `infrastructure` importing application code.
- **`src/infrastructure/adapters/config.ts`**: Provides `mailConfig()` (`NODE_SMTP_SENDER`, `NODE_MAIL_TRANSPORT`) and `supportEmail()`.
- **`src/infrastructure/adapters/logger.ts`** and **`src/infrastructure/observability/tracer.ts`**: Logging and the `withSpan` wrapper.
- **`src/modules/account/emails.ts`**, **`src/modules/account/services/mail.ts`**, **`src/modules/account/services/reap-inactive.ts`**, the account contract and integration tests, and **`src/app/boot-rendering.ts`**: These are in the graph as neighbors. The visible part of the file doesn't show how they use it.

## Notes
- The render context is exactly `data`, with no locale or `t` lookup. Producers translate every string up front, so the worker can render in another process hours later.
- `EmailJobPayload['request']` is the generated AsyncAPI contract type. Its `request` has `additionalProperties: false`, and everything in it must survive `JSON.stringify`.
- `root: process.cwd()` makes root-relative includes in templates (such as `/shared/templates/layouts/...`) resolve correctly however deep a module's template directory is.
- The `urgent` option only affects the queued path. It is meaningless inline.
- The docblock on `sendTemplatedEmail` says values in `request` override `from` and `html`, but `renderMessage` always sets `from` from config and ignores the job's own `from`. Treat the code as authoritative.
