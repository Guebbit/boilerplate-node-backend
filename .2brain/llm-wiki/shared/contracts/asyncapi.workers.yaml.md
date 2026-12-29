---
source: shared/contracts/asyncapi.workers.yaml
source_sha256: 7addf69e9464d4cf81093735d5e5f15f4fec22968055f622f378c69dbd848528
context_sha256: bea3cee2ca703dacc7b72d0b2afcc3c8591ab6382489aacf702f07e890640cfb
generated_at: 2026-12-29T05:58:02.482540+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/contracts/asyncapi.workers.yaml

## Purpose
A standalone AsyncAPI 3.0.0 document for the `worker.*` queues that belong to no domain. These are application-level jobs such as sending email and digesting images. It is the async counterpart of what `openapi.root.yaml` files under `system`. The `info` block exists only so the file can be linted like a module contract with `npm run lint:asyncapi:modules`.

## Key elements
- **Server `rabbitmqLocal`**: a local AMQP broker at `localhost:5672`. This file is the only section whose channels bind to it, so the broker stays out of the bundled `asyncapi.public.yaml`.
- **Channels**:
  - `worker.email.send`: ordinary email jobs.
  - `worker.email.urgent`: emails a person is waiting on, such as verification, password-reset, 2FA, export-ready and account-deletion mails. It uses the same message as `worker.email.send` but has its own consumer, so a backlog of ordinary mail can't delay it.
  - `worker.image.digest`: quarantined-upload digest jobs.
- **Operations**: each queue has a publish and a consume operation.
  - `workerEmailPublish`, `workerEmailUrgentPublish` and `workerImageDigestPublish` use `action: receive`. The application receives the enqueue request.
  - `workerEmailConsume`, `workerEmailUrgentConsume` and `workerImageDigestConsume` use `action: send`. The application hands the job to the worker.
- **Messages**: `EmailJobMessage` and `ImageDigestJobMessage`. Each is declared once and shared by both operations on its queue.
- **Schemas**:
  - `EmailJobPayload` requires `request`, `templateName` and `data`.
    - `request` is titled `EmailRequest`. It requires `to` and optionally takes `subject`, `text`, `html`, `replyTo`, `noReplyTo`, `messageId` and `inReplyTo`. `messageId` and `inReplyTo` must match an angle-bracketed Message-ID pattern.
    - `templateName` is the outbox name without a file extension.
    - `data` holds the already-translated values the template prints.
  - `ImageDigestJobPayload` requires `collection` (a registry key), `documentId` and `key` (the opaque key `imageStore.quarantine()` returned).

## Relationships
- **`src/modules/account/asyncapi.internal.yaml`**: a per-module contract of the same kind. Webhook delivery is deliberately not declared here, because it belongs to the webhooks module's own queue. Mail triggered by account flows (verification, password reset, deletion) goes through the urgent queue declared here.
- **`shared/contracts/spectral.asyncapi.modules.yaml`**: the ruleset behind `npm run lint:asyncapi:modules`, which validates this file like a module's.
- **`shared/rules/images.yaml`**: the image-handling rules sit alongside the `worker.image.digest` job, which writes results back through the modules' `imageTargets` entries.
- **`compose.override.yaml`**: the local environment definition that the `rabbitmqLocal` server entry would correspond to.
- **`CLAUDE.md`**: repository guidance for contributors and AI assistants.

## Notes
- Email delivery is at-least-once. The consumer acknowledges only after the transport accepts the mail. A failed render is retried up to `NODE_QUEUE_MAX_ATTEMPTS`, then parked in the dead queue. No mail is sent before the render succeeds.
- If the broker is unavailable, an email is not dropped. It is sent inline or held in a durable fallback queue.
- The image writeback is conditional on `pendingImageKey` still matching `key`. A stale or superseded job therefore can't overwrite a later upload, and a deleted document is detected.
- `EmailRequest` has a `title` so that Modelina doesn't generate a renumbered `AnonymousSchemaN` model.
- Both payload schemas set `additionalProperties: false`.
- No locale travels with an email job. The producer translates everything, including the `<html lang>` value and the footer.
