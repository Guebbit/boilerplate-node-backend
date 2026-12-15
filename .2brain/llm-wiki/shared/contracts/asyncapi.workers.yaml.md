---
source: shared/contracts/asyncapi.workers.yaml
source_sha256: 265fd17980cb2d1d6bec9c73fc82b4d8f6d91b45e770259875473edc2816725f
context_sha256: 3b9cafc250e6c211a736f317773f7aa1c5e4991c9f1810a8fb6049f31afcbf27
generated_at: 2026-12-14T10:20:10.814213+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/contracts/asyncapi.workers.yaml

## Purpose

A standalone AsyncAPI 3.0.0 document for the `worker.*` queues that belong to no domain (email delivery and image digesting). It is the async counterpart of what `openapi.root.yaml` files under `system`. It sits beside the root contract rather than inside a module, because sending an email is a verb that any module may need and the app should still make sense with no modules.

## Key elements

- **`info`**: exists only so the file is a valid standalone AsyncAPI document that `npm run lint:asyncapi:modules` can validate like a module's.
- **`servers.rabbitmqLocal`**: local RabbitMQ broker (`localhost:5672`, amqp). It is declared here because this is the only shared section whose channels bind to it.
- **Channels**:
  - `worker.email.send`: ordinary email queue.
  - `worker.email.urgent`: for mail a person is waiting on (verification, password reset, 2FA, export-ready, account-deletion links). It uses the same message as `worker.email.send` but has its own consumer, so a backlog of ordinary mail never delays it.
  - `worker.image.digest`: quarantined uploads waiting to be digested.
- **Operations**: each queue declares its message once and has two operations pointing at it. `...Publish` uses `action: receive` (the app receives the enqueue request). `...Consume` uses `action: send` (the app hands the job to the worker).
  - `workerEmailPublish`, `workerEmailConsume`
  - `workerEmailUrgentPublish`, `workerEmailUrgentConsume`
  - `workerImageDigestPublish`, `workerImageDigestConsume`
- **Messages**: `EmailJobMessage` and `ImageDigestJobMessage`.
- **Schemas**:
  - `EmailJobPayload` requires `request`, `templateName` and `data`. `request` is titled `EmailRequest`, a closed object (`additionalProperties: false`) with a Nodemailer-like subset: `to` (required), `subject`, `text`, `html`, `replyTo`, `noReplyTo`, `messageId`, `inReplyTo`. `from` is an optional sender override.
  - `ImageDigestJobPayload` requires `collection` (a registry key, not a raw Mongo collection name), `documentId` and `key` (the opaque key returned by `imageStore.quarantine()`, never a filesystem path).

## Relationships

- **`asyncapi.root.yaml`**: the root is not a standalone document. This file is the standalone one that holds the non-domain queues beside it.
- **`spectral.asyncapi.modules.yaml`**: the `lint:asyncapi:modules` lint validates this file as it would a module's contract. This is the evident reason it carries `info`.
- **`src/modules/account/asyncapi.internal.yaml`**: a module-level contract of the same kind. Webhook delivery is stated to live in webhooks' own `asyncapi.internal.yaml`, not here.
- **`shared/rules/images.yaml`**: related to the image-digest queue (the image worker's processing rules). The visible content does not show the exact link.

## Notes

- Declaring `rabbitmqLocal` here keeps the broker out of the public AsyncAPI bundle an API client shares. That bundle merges only the shared sections, so a server that no shared channel can reach does not appear.
- Email publishing is not the system of record. If the broker is unavailable, the message is sent inline or held in a durable fallback queue, never dropped.
- The email consumer acks only after the transport accepts the message. Render failures are retried up to `NODE_QUEUE_MAX_ATTEMPTS`, then parked in the dead queue, and no mail is sent before the render succeeds.
- The image job is published only after the document that references `key` as `pendingImageKey` has been persisted. The consumer's writeback is conditional on `pendingImageKey` still matching `key`, so stale or superseded jobs cannot overwrite a later upload.
- `data` in the email payload is already translated by the producer (including the `<html lang>` value and footer), so no locale travels with the job.
- `messageId` and `inReplyTo` must match `^<[^<>\s@]+@[^<>\s@]+>$`, which keeps header-breaking characters out. `noReplyTo: true` suppresses the `Reply-To` header and leaves `replyTo` unread.
- The `title: EmailRequest` on the inline object keeps Modelina from generating a renumbering `AnonymousSchemaN` model.
- `templateName` is an outbox name without a file extension. It is shared with the twin backend, which renders with a different engine.
