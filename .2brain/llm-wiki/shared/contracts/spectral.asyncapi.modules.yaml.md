---
source: shared/contracts/spectral.asyncapi.modules.yaml
generated_at: 2026-12-19T04:36:14.860305+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/contracts/spectral.asyncapi.modules.yaml

## Purpose
Spectral ruleset behind `npm run lint:asyncapi:modules`. It lints each async-contract section (`src/modules/<name>/asyncapi.yaml` and `shared/contracts/asyncapi.workers.yaml`) on its own. Each section is a complete AsyncAPI document but not a complete API, so the rules that ask for service-wide facts are turned off. It is the async twin of `spectral.modules.yaml`.

## Key elements
- `extends: [[spectral:asyncapi, recommended]]` uses Spectral's built-in AsyncAPI ruleset, not the `@asyncapi/parser` ruleset.
- `asyncapi-3-tags: off` because the tag list is declared once in the root.
- `asyncapi-info-contact: off` and `asyncapi-info-license: off` because a section's `info` block only makes the file valid. The real contact and licence belong to the deployment.
- Override for the webhooks module's section (`src/modules/webhooks/asyncapi.yaml`, written `../../src/modules/webhooks/asyncapi.yaml` in the glob): `asyncapi-unused-components-schema: off`. The section declares `WebhookHeaders`, but the events that use it live in the owning modules' `asyncapi.webhooks.yaml` fragments, which the bundler merges in.
- Override for `asyncapi.domain-events.yaml`: `asyncapi-servers: off`. Domain events bind to no server, because they go through the outbox or are emitted in-process.

## Relationships
- `asyncapi.root.yaml` declares the service-wide facts (tags, id, `info` prose) that this ruleset stops sections from restating.
- `asyncapi.workers.yaml` is linted standalone under this ruleset. It declares its own server, `rabbitmqLocal`, beside the queues.
- `asyncapi.domain-events.yaml` gets the `asyncapi-servers: off` override.
- `spectral.asyncapi.names.yaml` is a neighbor in the graph. The file doesn't reference it, so no interaction is visible here.

## Notes
- Server rules (`asyncapi-servers`, `asyncapi-channel-servers`) are deliberately left ON. Each section declares the servers its channels bind to, for example `sseLocal` in the observability module. This also lets the public bundle drop the broker by dropping the section.
- `id` and `defaultContentType` are not configured here. `spectral:asyncapi` has no rule for either. `npm run lint:asyncapi` checks them with `@asyncapi/parser`'s ruleset against the full and public bundles, where they are real defects.
- The webhooks section's unused-schema check happens on the merged bundle, not on the section alone.
- The `files` globs in `overrides` are relative to the ruleset file's location.
