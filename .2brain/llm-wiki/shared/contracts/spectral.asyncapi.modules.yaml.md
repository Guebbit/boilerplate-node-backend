---
source: shared/contracts/spectral.asyncapi.modules.yaml
generated_at: 2026-12-14T07:31:18.494029+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/contracts/spectral.asyncapi.modules.yaml

## Purpose
A Spectral ruleset (run by `npm run lint:asyncapi:modules`) for linting a single section of the async contract on its own. Sections such as `src/modules/<name>/asyncapi.yaml` and `shared/contracts/asyncapi.workers.yaml` are complete AsyncAPI documents but not complete APIs, so the rules that demand service-wide facts are switched off here. It is the async counterpart of `spectral.modules.yaml`.

## Key elements
- `extends: [[spectral:asyncapi, recommended]]`: uses Spectral's built-in AsyncAPI ruleset, not the parser's own ruleset.
- `asyncapi-3-tags: off`: the tag list is the service's and is declared once in the root.
- `asyncapi-info-contact: off` and `asyncapi-info-license: off`: a section's `info` block only exists to make it a valid document. Contact and licence belong to the deployment.
- Override for the `webhooks` module's `asyncapi.yaml` (path written as `../../src/modules/webhooks/asyncapi.yaml`): turns `asyncapi-unused-components-schema` off. That section declares the shared `WebhookHeaders`, while the events using them live in the owning modules' `asyncapi.webhooks.yaml` fragments, which the bundler merges in.
- Override for `asyncapi.domain-events.yaml`: turns `asyncapi-servers` off. Domain events bind to no server because they go through the outbox or are emitted in-process, not sent on a broker.

## Relationships
- `asyncapi.root.yaml`: holds the service-wide facts (tag list, id, `info` prose) that this ruleset stops sections from restating.
- `asyncapi.workers.yaml`: a section linted with this ruleset. It declares its own server, `rabbitmqLocal`, beside the queues.
- `asyncapi.domain-events.yaml`: linted with this ruleset and exempted from `asyncapi-servers` by the override.
- `spectral.asyncapi.names.yaml`: a sibling Spectral ruleset in the same directory. This file does not reference it.

## Notes
- Server rules (`asyncapi-servers`, `asyncapi-channel-servers`) deliberately stay ON. Each section declares the servers its channels bind to, so a channel bound to an undeclared server is a real defect. This also lets the public bundle drop the broker by dropping the section.
- `id` and `defaultContentType` have no rule in `spectral:asyncapi`, so nothing is disabled for them. Their warnings come from `@asyncapi/parser`'s ruleset, which `npm run lint:asyncapi` runs against the assembled bundles.
- The webhooks override path is relative (`../../src/modules/...`), while the domain-events override uses a bare filename. Both are resolved relative to this file's location.
- The webhooks section is still linted whole, once merged, as part of the full bundle by `npm run lint:asyncapi`.
