---
source: shared/contracts/spectral.asyncapi.modules.yaml
source_sha256: d90302af6f473e85d71b2671c1605f410b8a2d586e0fa5e564b7428aef04a48b
context_sha256: f93f5535c36f5c4bc5f4fce00c9319f8356381d762f7a8281183d555d18fe29a
generated_at: 2026-12-24T23:26:03.164689+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/contracts/spectral.asyncapi.modules.yaml

## Purpose

A Spectral ruleset (run via `npm run lint:asyncapi:modules`) for linting a single section of the AsyncAPI contract on its own. Sections such as `src/modules/<name>/asyncapi.yaml` and `shared/contracts/asyncapi.workers.yaml` are complete AsyncAPI documents but not complete APIs. Service-wide facts (tag list, id, `info` prose) are declared once in `asyncapi.root.yaml`. This ruleset turns off only the rules that would make a section restate those facts. It is the async counterpart of `spectral.modules.yaml`.

## Key elements

- `extends: [[spectral:asyncapi, recommended]]`: uses Spectral's built-in AsyncAPI ruleset. The file says this is chosen over the `@asyncapi/parser` ruleset so that root-level `id` and `defaultContentType` problems are not raised as per-section errors that can't be waived.
- `asyncapi-3-tags: off`: the tag list is service-wide and lives in the root.
- `asyncapi-info-contact: off` and `asyncapi-info-license: off`: a section's `info` exists only to make it a valid document, and contact and licence belong to the deployment.
- Override for the webhooks module's `asyncapi.yaml` section (path given in the file as `'../../src/modules/webhooks/asyncapi.yaml'`): `asyncapi-unused-components-schema: off`. The section declares the shared `WebhookHeaders`, but the events that use them are merged in from the owning modules' `asyncapi.webhooks.yaml` fragments by the bundler.
- Override for `asyncapi.domain-events.yaml`: `asyncapi-servers: off`. Domain events bind to no server on purpose, because they go through the outbox or are emitted in-process rather than sent on a broker.

## Relationships

- `asyncapi.root.yaml`: owns the service-wide facts (tags, id, `info` prose) whose rules are disabled here.
- `asyncapi.workers.yaml`: a section linted with this ruleset. It declares its own server, `rabbitmqLocal`, beside the queues.
- `asyncapi.domain-events.yaml`: linted here, with a file-specific override that disables `asyncapi-servers`.

## Notes

- Server rules (`asyncapi-servers`, `asyncapi-channel-servers`) are deliberately left ON. Each section declares the servers its channels bind to, for example `sseLocal` in the observability module. This is what lets the public bundle drop the broker by dropping the section.
- `id` and `defaultContentType` are not named here because `spectral:asyncapi` has no rule for them. Warnings about them come from `@asyncapi/parser`'s ruleset, which `npm run lint:asyncapi` runs against the assembled bundles (the full bundle and the public bundle).
- The webhooks override path is relative to this file. The merged webhooks section is linted whole as part of the full bundle.
