---
source: shared/contracts/asyncapi.workers.yaml
source_sha256: 265fd17980cb2d1d6bec9c73fc82b4d8f6d91b45e770259875473edc2816725f
context_sha256: 82809196646e72c175a6b9d9f66676ed4720602a634c27b39ed0f1ae0049e3bc
generated_at: 2026-12-24T23:25:13.066261+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/contracts/asyncapi.workers.yaml

## Purpose
A standalone AsyncAPI 3.0.0 document for the `worker.*` queues that belong to no domain, such as email and image digesting. It is the async counterpart of what `openapi.root.yaml` files under `system`. It sits beside the root contract so these queues don't have to live inside whichever domain enqueues the most jobs. Webhook delivery is excluded, because it has its own queue in `src/modules/notes/asyncapi.domain-events.yaml`.

## Key elements
- **Server `rabbitmqLocal`**: AMQP broker at `localhost:5672`. This file is the only section whose channels bind to it.
- **Channels**:
  - `worker.email.send`: the ordinary email queue.
  - `worker.email.urgent`: the same `EmailJobMessage` on its own queue and consumer. It is for mail a person is waiting on (verification, password reset, 2FA, export-ready and account-deletion links), so a backlog of ordinary mail can't delay it.
  - `worker.image.digest`: carries `ImageDigestJobMessage`.
- **Operations**: each queue has a `...Publish` operation and a `...Consume` operation.
  - `workerEmailPublish`, `workerEmailConsume`
  - `workerEmailUrgentPublish`, `workerEmailUrgentConsume`
  - `workerImageDigestPublish`, `workerImageDigestConsume`
  - Publish uses `action: receive` (the application receives the enqueue request). Consume uses `action: send` (the application hands the job to the worker).
- **Messages**: `EmailJobMessage` and `ImageDigestJobMessage`. Each is declared once and shared by both operations on its channel.
- **Schemas**:
  - `EmailJobPayload`: requires `request`, `templateName` and `data`. `request` is titled `EmailRequest`, a Nodemailer `SendMailOptions` subset that requires `to`. It also has `subject`, `text`, `html`, `replyTo`, `noReplyTo`, `messageId` and `inReplyTo`.
  - `ImageDigestJobPayload`: requires `collection`, `documentId` and `key`.

## Relationships
- **`asyncapi.root.yaml`**: this file is its sibling. Unlike the root, this one is a full AsyncAPI document, and `info` exists only to make it valid.
- **`spectral.asyncapi.modules.yaml`**: the `npm run lint:asyncapi:modules` target validates this file the same way it validates a module's contract.
- **`scripts/audit/spec-gaps/SKILL.md`**: a neighbor in the dependency graph. The visible content doesn't show how it uses this file.

## Notes
- Declaring `rabbitmqLocal` here keeps the broker out of the public API bundle. That bundle merges only shared sections, so a server that no shared channel reaches never appears in it.
- Direction is read from `action`, not from a second message declaration with the same payload.
- `EmailRequest` has an explicit `title` so Modelina doesn't generate an unstable `AnonymousSchemaN` name.
- Email delivery:
  - The broker is an optimisation, not the system of record. If it is unavailable, the email is sent inline or held in a durable fallback queue.
  - The consumer acknowledges only after the transport accepts the message.
  - Render failures are retried up to `NODE_QUEUE_MAX_ATTEMPTS`, then parked in the dead queue. No mail is sent before the render succeeds.
- `replyTo` and `noReplyTo`: `noReplyTo: true` sends no `Reply-To` header, and `replyTo` is then ignored.
- `messageId` and `inReplyTo` are validated against `^<[^<>\s@]+@[^<>\s@]+>$`.
- `templateName` is an outbox name without a file extension. It is shared with the twin backend, which uses a different render engine.
- Email `data` is already translated by the producer, so no locale travels with the job.
- Image digest:
  - The job is published only after the document referencing `key` as `pendingImageKey` has been persisted.
  - The consumer's writeback is conditional on `pendingImageKey` still matching `key`. A stale or superseded job therefore can't overwrite a later upload.
