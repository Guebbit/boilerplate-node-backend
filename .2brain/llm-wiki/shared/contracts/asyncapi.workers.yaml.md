---
source: shared/contracts/asyncapi.workers.yaml
source_sha256: 7addf69e9464d4cf81093735d5e5f15f4fec22968055f622f378c69dbd848528
context_sha256: 7ba9c97e410df69ac29810df02e59e9bcc617ac875a2b7d36e10853f4ba42fed
generated_at: 2026-12-29T05:11:06.728876+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/contracts/asyncapi.workers.yaml

## Purpose
A standalone AsyncAPI 3.0.0 document for the `worker.*` queues that belong to no domain: email delivery and image digesting. It is the async counterpart of what `openapi.root.yaml` files under `system`. Sending an email is a verb rather than a domain, so its contract sits beside the root instead of inside whichever module enqueues the most jobs. Webhook delivery is not here. It is webhooks' own queue, in `src/modules/webhooks/asyncapi.internal.yaml`.

## Key elements
- **Server `rabbitmqLocal`**: `localhost:5672`, AMQP. Only this file's channels bind to it.
- **Channels**:
  - `worker.email.send`: ordinary email jobs.
  - `worker.email.urgent`: urgent email jobs, for mails a person is waiting on (verification, password reset, two-factor code, export-ready and account-deletion links). It uses the same message as `worker.email.send` but has its own consumer, so a backlog of ordinary mail never delays it.
  - `worker.image.digest`: quarantined uploads waiting to be digested.
- **Operations**: each queue has a `...Publish` and a `...Consume` operation.
  - `workerEmailPublish` and `workerEmailConsume`
  - `workerEmailUrgentPublish` and `workerEmailUrgentConsume`
  - `workerImageDigestPublish` and `workerImageDigestConsume`
- **Messages**:
  - `EmailJobMessage` points to `EmailJobPayload`.
  - `ImageDigestJobMessage` points to `ImageDigestJobPayload`.
- **`EmailJobPayload`** (`additionalProperties: false`):
  - Required fields are `request`, `templateName` and `data`.
  - `request` is titled `EmailRequest`. It is a Nodemailer `SendMailOptions` subset with `to` required and the optional fields `subject`, `text`, `html`, `replyTo`, `noReplyTo`, `messageId` and `inReplyTo`.
  - `messageId` and `inReplyTo` must match the pattern `^<[^<>\s@]+@[^<>\s@]+>$`.
  - `templateName` is the outbox name without a file extension.
  - `data` holds values the producer has already translated, so no locale travels with the job.
- **`ImageDigestJobPayload`**: required `collection` (a registry key, not a raw Mongo collection name), `documentId`, and `key` (the opaque key returned by `imageStore.quarantine()`, never a filesystem path).

## Relationships
- **`shared/contracts/spectral.asyncapi.modules.yaml`**: the header says `npm run lint:asyncapi:modules` validates this file like a module's AsyncAPI document. The ruleset is presumably the Spectral rules for that lint. The file doesn't say how they are wired.
- **`CLAUDE.md`, `compose.override.yaml`, `scripts/audit/spec-gaps/SKILL.md`**: related in the dependency graph. The file's content doesn't show how they interact with it. `rabbitmqLocal` is a local broker, which probably relates to the compose setup.
- **`asyncapi.public.yaml`**: declaring `rabbitmqLocal` here is what keeps the broker out of the public bundle. That bundle merges only the shared sections, so a server no shared channel can reach never appears in it.
- **Code referenced in the descriptions**: `infrastructure/adapters/email.worker.ts` (the email consumer), `enqueueEmail` (the producer), `kernel/registry.ts`, `imageStore.quarantine()`, and the `NODE_QUEUE_MAX_ATTEMPTS` setting.

## Notes
- **Direction is read from `action`.** Each queue declares its message once. `...Publish` uses `action: receive`, meaning the application receives the enqueue request. `...Consume` uses `action: send`, meaning the application hands the job to the worker. No second message declaration exists for the opposite direction.
- **Broker outages never drop email.** The `enqueueEmail` publisher falls back to sending inline or to a durable fallback queue. The broker is described as an optimisation, never the system of record.
- **Email acknowledgement and retry.** The consumer acknowledges only after the transport accepts the message. Render failures are retried up to `NODE_QUEUE_MAX_ATTEMPTS`, then parked in the dead queue. No mail is sent before the render succeeds.
- **Image digest ordering.** The job is published only after the document that names the upload as its `pendingImageKey` has been persisted. The writeback is conditional on `pendingImageKey` still matching `key`. A stale or superseded job therefore can't overwrite a later upload, and a deleted document is detected.
- **`title: EmailRequest`** is set so the generated model isn't an `AnonymousSchemaN`, which Modelina renumbers whenever an unrelated schema is added.
- **`info`** exists only to make this a valid standalone document.
