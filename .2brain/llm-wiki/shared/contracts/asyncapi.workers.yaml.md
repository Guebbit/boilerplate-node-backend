---
source: shared/contracts/asyncapi.workers.yaml
source_sha256: 265fd17980cb2d1d6bec9c73fc82b4d8f6d91b45e770259875473edc2816725f
context_sha256: 64a121a56a7ab6836a62033b846e8c32352b3c9047a603f13a689beb063457b2
generated_at: 2026-12-14T07:30:26.211071+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/contracts/asyncapi.workers.yaml

## Purpose
A standalone AsyncAPI 3.0.0 document for the `worker.*` queues that belong to no domain: email delivery and image digesting. It sits beside the root contract rather than inside a module, because sending an email is a verb that no single domain owns. `info` exists only so the file is a valid document that `npm run lint:asyncapi:modules` can lint like a module's contract. Webhook delivery is deliberately excluded; it is webhooks' own queue, declared in the webhooks module's own internal AsyncAPI file.

## Key elements
- **Server `rabbitmqLocal`**: AMQP broker at `localhost:5672`. Only this file's channels bind to it.
- **Channels**:
  - `worker.email.send`: ordinary email jobs.
  - `worker.email.urgent`: the same message on its own queue and consumer, for mail a person is waiting on (verification, password reset, 2FA, export-ready and account-deletion links), so a backlog of ordinary mail never delays it.
  - `worker.image.digest`: quarantined-upload digest jobs.
- **Operations**: each queue has one message and two operations, with direction read from `action`.
  - `workerEmailPublish`, `workerEmailUrgentPublish`, `workerImageDigestPublish` use `action: receive`. The application receives the enqueue request.
  - `workerEmailConsume`, `workerEmailUrgentConsume`, `workerImageDigestConsume` use `action: send`. The application hands the job to the worker.
- **Messages**: `EmailJobMessage` (shared by both email channels) and `ImageDigestJobMessage`.
- **Schemas**:
  - `EmailJobPayload` requires `request`, `templateName` and `data`. `request` is titled `EmailRequest`, a Nodemailer `SendMailOptions` subset with `to` required, optional `subject`, `text`, `html`, `replyTo`, `noReplyTo`, `messageId` and `inReplyTo`, and `additionalProperties: false`. The payload also carries an optional `from` override.
  - `ImageDigestJobPayload` requires `collection` (a registry key, not a raw Mongo collection name), `documentId` and `key` (the opaque key from `imageStore.quarantine()`, never a filesystem path).

## Relationships
- `asyncapi.root.yaml` is the root contract. This file is its standalone async counterpart for the queues that belong to no domain, kept separate from the root.
- `spectral.asyncapi.modules.yaml` holds the lint rules. The `lint:asyncapi:modules` script validates this file the same way it validates a module contract.
- The audit skills `reachability`, `spec-drift` and `spec-gaps` (under `scripts/audit/`) are graph neighbors. The visible content doesn't show how they use this file.
- Declaring `rabbitmqLocal` here keeps the broker out of the public bundle an API client shares. That bundle merges only the shared sections, so a server no shared channel can reach never appears in it.

## Notes
- The email consumer acknowledges only after the transport accepts the message, so a worker that dies mid-send returns the job to the queue.
- Render failures are retried up to `NODE_QUEUE_MAX_ATTEMPTS`, then parked in the dead queue. No mail is sent before the render succeeds.
- When the broker is unavailable, `enqueueEmail` never drops the message. It sends inline or holds it in a durable fallback queue, so the broker is not the system of record.
- `templateName` is an outbox name without a file extension. It is shared with the twin backend, which uses a different render engine.
- `data` arrives already translated by the producer, including `<html lang>` and the footer line, so no locale travels with the job.
- The image writeback is conditional on `pendingImageKey` still matching `key`. A stale or superseded job therefore can't overwrite a later upload, and a deleted document is detected rather than ignored.
- The image job is published only after the referencing document is persisted.
- The `title: EmailRequest` on the inline object keeps Modelina from generating a renumbered `AnonymousSchemaN`.
- The `messageId` and `inReplyTo` patterns keep header-breaking characters out of the headers.
