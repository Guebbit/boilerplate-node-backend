---
source: src/infrastructure/adapters/mailer.ts
source_sha256: be6e99ab047edf17e2192ae4c97f27dbd9f6b8fde9eac9d55accb779711ee3ca
context_sha256: e22d360cd216eca7b055ac18bba3afe4d3213c1d156f61d1b39849a477ec51a2
generated_at: 2026-12-29T05:16:02.792271+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/adapters/mailer.ts

## Purpose
The mail adapter. It renders EJS templates into a complete nodemailer envelope and delivers it through the configured named transport. It can send inline or hand the job to a queue for a worker to send. Controllers use it to send mail without knowing which transport or broker is in use.

## Key elements
- **`sendTemplatedEmail(request, templateName, data)`**: sends synchronously inside an `email.send` OTel span.
  - Resolves the transport with `resolveMailTransport()` and calls `transport.send({ request, templateName, data, render })`.
  - Logs `messageId` when the transport returns an info object. It does not catch errors, so rejections reach `withSpan` and the caller.
  - An unknown `NODE_MAIL_TRANSPORT` surfaces as a rejection, not a synchronous throw.
- **`enqueueEmail(request, templateName, data, { urgent })`**: the function controllers should call.
  - It calls `dispatchJob<EmailJobPayload>` with `EMAIL_QUEUE`, or `EMAIL_URGENT_QUEUE` when `urgent` is set.
  - If the outcome is `inline` (no broker configured), it calls `sendTemplatedEmail` directly.
  - Otherwise it logs at debug level that the job was held or queued.
  - Its doc comment says it never rejects: failures are logged and resolved. The code that handles that is cut off in the source I was given.
- **`renderMessage` (internal)**: renders the template with `ejs.renderFile` and builds the `SendMailOptions` from named fields only.
  - `from` is always the configured `NODE_SMTP_SENDER`.
  - `replyTo` defaults to `supportEmail()`, and `noReplyTo` suppresses it.
  - `messageId`, `inReplyTo` and `references` are set only when provided.
  - `html` is `request.html` if the producer supplied it, otherwise the rendered template.
- **`EmailContent` (interface)**: `{ template, subject, data }`, the shape a module's `emails.ts` builder returns. `template` is named `<module>.<template>` with no extension.
- **Re-exports** from `template-registry`: `registerTemplateDirectories`, `templateFile`, `registeredTemplateNames`.

## Relationships
- **`mail-transports`**: `resolveMailTransport` picks the transport. The mailer passes it a lazy `render` callback, so the transport decides whether to render.
- **`job-dispatch` and `queue`**: `dispatchJob` does the queueing, and `EMAIL_QUEUE` and `EMAIL_URGENT_QUEUE` name the queues. The queue names live in the adapter so the producer and the worker agree on them without `infrastructure` importing application code.
- **`email.worker`**: the consumer of those queues. Its payload type is the shared `EmailJobPayload` from `@types`.
- **`template-registry`**: provides `templateFile`, which maps a template name to a path, and the re-exported registration functions.
- **`config`**: supplies `mailConfig()` (`NODE_SMTP_SENDER`, `NODE_MAIL_TRANSPORT`) and `supportEmail()`.
- **`logger`**: used for the sent and queued log lines.
- **`observability/tracer`**: `withSpan` wraps each send.
- **Tests**: `mailer-dispatch.test.ts`, `mailer-message.test.ts` and `email.worker.test.ts`, with `fixture-mail.ts` and `mailer-templates.ts` as support files.
- **`app/boot-rendering`**: listed as a graph neighbor. The visible code shows no direct interaction.

## Notes
- **Envelope safety:** the message is built from named fields, never by spreading the job's request. A forged job therefore cannot set `from`, `cc`, `bcc`, `headers` or `envelope`.
- **Queue payload:** the payload carries the template name and data, not rendered HTML, and rendering happens on the consumer side. The payload must be JSON-serializable, so streams, Buffers and functions will not survive the round trip.
- **Translation:** `data` is the whole render context. The producer translates every string before the job is created, so the renderer and worker have no locale lookup.
- **Template includes:** EJS runs with `root: process.cwd()`, so root-relative includes such as `/shared/templates/layouts/...` resolve from the project root.
- **Tracing:** span attributes include `messaging.system` and `email.template`. They never include the recipient, because trace backends do not apply the logger's redaction.
- **Tests:** `template-registry` is kept free of `ejs` and `nodemailer` imports, because `tests/support/setup.ts` needs it that way.
