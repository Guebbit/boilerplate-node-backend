---
source: src/infrastructure/adapters/mailer.ts
source_sha256: be6e99ab047edf17e2192ae4c97f27dbd9f6b8fde9eac9d55accb779711ee3ca
context_sha256: 18c22246848c3904ce45d56daf3fd0afbf6b4375671f0f1d8d698ff7c2a8e3a5
generated_at: 2026-12-29T06:03:15.942295+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/adapters/mailer.ts

## Purpose
The mail adapter. It renders EJS templates into complete nodemailer messages and delivers them through the configured named transport. It can do this inline or through the job queue. Callers use it as the single public surface for sending email.

## Key elements
- **`sendTemplatedEmail(request, templateName, data)`**: Sends synchronously inside an `email.send` OTel span.
  - It resolves the transport with `resolveMailTransport`, then calls `transport.send({ request, templateName, data, render })`.
  - It logs `messageId` when the transport returns info.
  - Rejections propagate, so `withSpan` can mark the span as errored and a queue worker can nack.
  - An unknown `NODE_MAIL_TRANSPORT` rejects the promise.
- **`enqueueEmail(request, templateName, data, { urgent })`**: The function controllers should call.
  - It builds a job with `dispatchJob<EmailJobPayload>`, using `EMAIL_URGENT_QUEUE` when `urgent` is set and `EMAIL_QUEUE` otherwise.
  - If the outcome is `inline`, because no broker is configured, it calls `sendTemplatedEmail` directly.
  - Otherwise it logs a debug message. The visible text distinguishes a `held` outcome ("Email job held for a worker.").
  - The docs say it never rejects: failures are logged and resolved.
  - The queue payload carries the template name and data, not rendered HTML.
- **`EmailContent`** (interface): The finished content of one email, with these fields:
  - `template`: named `<module>.<template>`, with no extension.
  - `subject`: already translated.
  - `data`: everything the template prints, already translated.
  - Modules' `emails.ts` files return this type.
- **`renderMessage`** (private): Calls `ejs.renderFile` and returns `SendMailOptions`. It is passed to transports as the `render` callback.
- **Re-exports** from `template-registry`: `registerTemplateDirectories`, `templateFile`, `registeredTemplateNames`.

## Relationships
- **`config.ts`**: Provides `mailConfig()` (`NODE_SMTP_SENDER`, `NODE_MAIL_TRANSPORT`) and `supportEmail()`.
- **`mail-transports.ts`**: `resolveMailTransport` picks the transport that actually sends.
- **`template-registry.ts`**: `templateFile` maps a template name to a path. It is a leaf module, so its re-exports keep other callers importing from `mailer.ts`.
- **`queue.ts`**: Supplies `EMAIL_QUEUE` and `EMAIL_URGENT_QUEUE`. Producer and consumer share these names.
- **`job-dispatch.ts`**: `dispatchJob` publishes the job and reports `inline` or `held` outcomes.
- **`email.worker.ts`**: Consumes the queued `EmailJobPayload`. The producer is typed against the same type the worker declares.
- **`logger.ts`**: Used for the info log and the debug log.
- **`tracer.ts`**: `withSpan` wraps the send in an `email.send` span.
- **Module code** (`modules/account/emails.ts`, `services/mail.ts`, `services/reap-inactive.ts`) and the account contract and integration tests are neighbors in the graph. This excerpt doesn't show how they use the file.
- **`app/boot-rendering.ts`**: Also a neighbor. This excerpt doesn't show how it interacts with this file.

## Notes
- **Message fields:** The message is built from named fields only and never spreads the job's request. A forged job therefore can't inject `from`, `cc`, `bcc`, `headers` or `envelope`. `from` is always the configured sender.
- **Reply-To:** It defaults to `supportEmail()`, since the sender is typically `noreply@`. Setting `noReplyTo` omits it.
- **Thread headers:** `messageId` is passed through when set. `inReplyTo` sets both `inReplyTo` and `references`.
- **HTML override:** A supplied `request.html` replaces the rendered template.
- **Translation:** The render context is exactly `data`, with no locale lookup or `t` function. Producers must translate every string before sending or enqueueing.
- **Template includes:** EJS runs with `root: process.cwd()`, so root-relative includes like `/shared/templates/layouts/...` resolve from the project root.
- **Serialization:** The request and data must be JSON-serializable, because the queue stringifies the payload.
- **Tracing:** Span attributes never include the recipient, because trace backends don't redact personal fields. The attributes are `messaging.system` and `email.template`.
- **OTel import:** `ATTR_MESSAGING_SYSTEM` comes from the `/incubating` subpath.
- **Template-registry split:** `template-registry` has no `ejs` or `nodemailer` imports. This keeps `tests/support/setup.ts` working.
