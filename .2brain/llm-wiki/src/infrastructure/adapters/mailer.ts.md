---
source: src/infrastructure/adapters/mailer.ts
source_sha256: a7ae80fe4f2da8a791f7eed36d8b50b20be060490080803ba6fbdca3a85560fe
context_sha256: e22d360cd216eca7b055ac18bba3afe4d3213c1d156f61d1b39849a477ec51a2
generated_at: 2026-12-14T07:44:02.901897+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/adapters/mailer.ts

## Purpose
The mail adapter. It renders an EJS template into a nodemailer envelope and delivers it through the transport named in config. It can send inline or go through the job queue. Controllers call `enqueueEmail`. The queue worker and the inline fallback path use `sendTemplatedEmail`.

## Key elements
- **`sendTemplatedEmail(request, templateName, data)`**: sends synchronously inside an `email.send` OTel span.
  - It sets `messaging.system` (from `NODE_MAIL_TRANSPORT`) and `email.template` as span attributes. It never records the recipient.
  - It resolves the transport with `resolveMailTransport` inside the promise chain, so an unknown transport name becomes a rejection rather than a sync throw.
  - It calls `transport.send({ request, templateName, data, render })`, then logs `Message sent.` with the `messageId` if the transport returned info.
  - It has no `.catch`, so errors propagate to `withSpan` and the caller or worker.
- **`enqueueEmail(request, templateName, data, { urgent })`**: the function controllers should call.
  - It calls `dispatchJob<EmailJobPayload>` with `EMAIL_URGENT_QUEUE` when `urgent` is set, otherwise `EMAIL_QUEUE`.
  - If the outcome is `inline` (no broker configured), it calls `sendTemplatedEmail`.
  - Otherwise it logs a debug line (`held` or queued).
  - The doc comment says it never rejects: failures are logged and resolved, so callers can fire and forget.
  - The queue carries the template name and data, not rendered HTML.
- **`EmailContent`**: interface with `template` (`<module>.<template>`, no extension), `subject` and `data`. It is what a module's email-builder file returns and a controller passes to `enqueueEmail`.
- **`renderMessage` (internal)**: builds the `SendMailOptions` from named fields only.
  - It renders with `ejs.renderFile(templateFile(name), { ...data }, { root: process.cwd() })`.
  - `from` is always `mailConfig().NODE_SMTP_SENDER`.
  - `replyTo` is `request.replyTo` or `supportEmail()`. `noReplyTo` omits it.
  - `messageId` and `inReplyTo` are passed through when set, and `references` is set to the same value as `inReplyTo`.
  - `html` is `request.html` if the producer supplied it, otherwise the rendered template.
- **Re-exports** from `template-registry`: `registerTemplateDirectories`, `templateFile` and `registeredTemplateNames`.

## Relationships
- **`template-registry.ts`**: supplies `templateFile`. The re-exports keep this file as the single public import for mail callers.
- **`mail-transports.ts`**: `resolveMailTransport` picks the transport. The transport receives a `render` callback from this file.
- **`job-dispatch.ts` and `queue.ts`**: `dispatchJob` and the `EMAIL_QUEUE` / `EMAIL_URGENT_QUEUE` names. The queue names live in the adapter so producer and consumer agree.
- **`email.worker.ts`**: the consumer of those queues, using the same `EmailJobPayload` type. It is not imported here; the relationship is the shared payload and queue names.
- **`config.ts`**: `mailConfig` and `supportEmail`.
- **`logger.ts`**: logging.
- **`tracer.ts`**: `withSpan`.
- **`@types` (`src/types/index.ts`)**: `EmailJobPayload`, the generated AsyncAPI contract type.
- **Tests**: `mailer-dispatch.test.ts`, `mailer-message.test.ts`, `email.worker.test.ts`, and the support files `fixture-mail.ts` and `mailer-templates.ts`.
- **`boot-rendering.ts`**: a graph neighbor. This file shows no direct interaction with it.

## Notes
- The message is built from named fields and never spreads the job request. A forged job cannot inject `from`, `cc`, `bcc`, `headers` or `envelope`.
- Templates get exactly `data` as their render context, with no locale or `t`. Producers must translate every string before enqueueing.
- `root: process.cwd()` makes root-relative EJS includes (`/shared/templates/...`) resolve regardless of where the template lives.
- `request` must survive `JSON.stringify`. Streams, Buffers and functions will not survive the queue round trip.
- `template-registry` is kept free of `ejs`/`nodemailer` imports because `tests/support/setup.ts` depends on that.
- The `sendTemplatedEmail` JSDoc says anything passed in `request` overrides `from` and `html`. The code always uses the configured `from`, and only `html` can be overridden.
- `urgent` only matters on the queued path.
