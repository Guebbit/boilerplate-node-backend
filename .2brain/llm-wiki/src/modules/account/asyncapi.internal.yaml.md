---
source: src/modules/account/asyncapi.internal.yaml
source_sha256: 8d10608a20725e79d10a0b467fd302f4a8d6ecd2b50b886a8aa6e3822079b4dd
context_sha256: c8d97dc83577c3ea691cf09e3a01765aa63b2e1731719642b52357aed9425a8d
generated_at: 2026-12-14T11:09:57.885197+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/asyncapi.internal.yaml

## Purpose
Declares the account module's private AsyncAPI queue for personal-data export jobs. It is a fragment, not a standalone document: it has no `asyncapi`/`info`/`servers` and is merged only into the backend-only `asyncapi.yaml`, never into the public variant of the spec, so the paired frontend never sees it.

## Key elements
- **Channel `worker.account.export`**: the export job queue, bound to the `rabbitmqLocal` server. `POST /account/export` enqueues one message per request, and the account module's consumer builds the file.
- **Operation `workerAccountExportPublish`** (`action: receive`): enqueues one account's export build. At most one job per account is outstanding, and the job carries the subject the request saw.
- **Operation `workerAccountExportConsume`** (`action: send`): the worker collects every section one at a time, writes them to the private export store, and mails the link. A failure marks the record `failed`, and a record still `building` past the job's time limit also counts as `failed`.
- **Message `AccountExportJobMessage`**: titled "Account export job", with payload `AccountExportJobPayload`.
- **Schema `AccountExportJobPayload`**: an object with `additionalProperties: false` and three required string fields:
  - `exportId`: the `accountexports` row, created `building` before publish. It follows the Claim Check pattern, so a lost message still leaves a queryable trace.
  - `userId`: the account being exported. The job looks up the address from the account itself, so the message never carries a mailbox.
  - `locale`: the language the mail is written in.

## Relationships
- `shared/contracts/asyncapi.workers.yaml` declares the `rabbitmqLocal` server that the channel's `$ref: '#/servers/rabbitmqLocal'` resolves against. The reference only resolves after bundling.

## Notes
- It is excluded from the `lint:asyncapi:modules` glob because it is incomplete on its own. It is validated only as part of the bundled output via `npm run lint:asyncapi`.
- The operation `action` values look inverted relative to their names (`...Publish` is `receive`, `...Consume` is `send`). This is the file's existing convention, so keep it in mind when editing.
- It follows the same private-queue pattern as `src/modules/webhooks/asyncapi.internal.yaml`.
