---
source: shared/contracts/asyncapi.workers.yaml
generated_at: 2026-12-19T04:35:43.406599+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/contracts/asyncapi.workers.yaml

## Purpose
A standalone AsyncAPI 3.0.0 document for the `worker.*` queues that belong to no domain: email delivery and image digesting. It sits beside the root contract so these cross-cutting queues aren't filed under whichever module enqueues the most jobs. Webhook delivery is deliberately excluded because it is webhooks' own queue, declared in that module's own AsyncAPI contract (`asyncapi.internal.yaml`).

## Key elements
- **Server `rabbitmqLocal`**: local AMQP broker at `localhost:5672`. This file is the only section whose channels bind to it.
- **Channels**
  - `worker.email.send`: ordinary email jobs.
  - `worker.email.urgent`: mail a person is waiting on (verification, password reset, 2FA, export-ready and account-deletion links). It uses the same message as `worker.email.send` but has its own consumer, so a backlog of ordinary mail can't delay it.
  - `worker.image.digest`: quarantined uploads waiting to be digested.
- **Operations**: each queue has a Publish and a Consume operation over a single shared message.
  - `workerEmailPublish`, `workerEmailUrgentPublish` and `workerImageDigestPublish` use `action: receive`. The application receives the enqueue request.
  - `workerEmailConsume`, `workerEmailUrgentConsume` and `workerImageDigestConsume` use `action: send`. The application hands the job to the worker.
- **Messages**: `EmailJobMessage` and `ImageDigestJobMessage`.
- **Schemas**
  - `EmailJobPayload` requires `request`, `templateName` and `data`. `request` is titled `EmailRequest`, a Nodemailer `SendMailOptions` subset. `to` is required, and the optional fields are `subject`, `text`, `html`, `replyTo`, `noReplyTo`, `messageId` and `inReplyTo`. `from` is an optional sender override.
  - `ImageDigestJobPayload` requires `collection`, `documentId` and `key`. `collection` is a registry key, not a raw Mongo collection name. `key` is the opaque key returned by `imageStore.quarantine()`.
  - The rest of the image payload definition is not covered here.

## Relationships
- **`asyncapi.root.yaml`**: this file is the async counterpart of the system-level contract the root holds. The root is not itself a standalone AsyncAPI document, and this file is.
- **`spectral.asyncapi.modules.yaml`**: `npm run lint:asyncapi:modules` validates this file the same way it validates a module's contract. This is why `info` exists.

## Notes
- Each queue declares its message once, and direction is read from `action`. Don't add a second message declaration with the same payload.
- Only shared sections are merged into the public bundle an API client shares. Binding the broker server only here keeps `rabbitmqLocal` out of that bundle.
- Email jobs are consumed by `infrastructure/adapters/email.worker.ts` and published via `enqueueEmail`. Publishing is not tied to the broker. If the broker is unavailable, the mail is sent inline or held in a durable fallback queue.
- The email consumer acks only after the transport accepts the message. Render failures are retried up to `NODE_QUEUE_MAX_ATTEMPTS`, then parked in the dead queue, and no mail is sent before the render succeeds.
- `EmailJobPayload` carries no locale. The producer translates `data`, including the `<html lang>` value and the footer line.
- `templateName` is an outbox name without a file extension. It is shared with the twin backend, which renders a different engine.
- `messageId` and `inReplyTo` must match `^<[^<>\s@]+@[^<>\s@]+>$`, which keeps header-breaking characters out. `noReplyTo: true` suppresses the `Reply-To` header entirely.
- The image writeback is conditional on `pendingImageKey` still matching `key`, so stale or superseded jobs can't overwrite a later upload. The digest job is published only after the referencing document has been persisted.
- The `title: EmailRequest` on the inline object gives the generated model a stable name. Without it, Modelina would produce an `AnonymousSchemaN` that gets renumbered whenever an unrelated schema is added.
