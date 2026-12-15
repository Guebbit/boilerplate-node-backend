---
source: shared/contracts/spectral.asyncapi.modules.yaml
source_sha256: d90302af6f473e85d71b2671c1605f410b8a2d586e0fa5e564b7428aef04a48b
context_sha256: bacc12f49d89c91d5c07b6d9d8638326744cbcfb4e59861c6d4fd7711b9d15b7
generated_at: 2026-12-14T10:21:01.595881+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/contracts/spectral.asyncapi.modules.yaml

## Purpose

A Spectral ruleset for linting a single AsyncAPI section on its own (`npm run lint:asyncapi:modules`). Sections such as `src/modules/<name>/asyncapi.yaml` and `shared/contracts/asyncapi.workers.yaml` are complete AsyncAPI documents but not complete APIs. Service-wide facts live once in the root contract document, so this ruleset turns off only the rules that would force each section to restate them.

## Key elements

- `extends: [[spectral:asyncapi, recommended]]`: uses Spectral's built-in AsyncAPI ruleset, not the `@asyncapi/parser` ruleset. The `@asyncapi/parser` ruleset would raise errors for the root-level `id` and `defaultContentType`, and those errors can't be waived per section.
- `asyncapi-3-tags: off`: the tag list is service-wide and declared in the root.
- `asyncapi-info-contact: off` and `asyncapi-info-license: off`: a section's `info` block only makes the file valid. Contact and licence belong to the deployment.
- Override for `src/modules/webhooks/asyncapi.yaml`: turns `asyncapi-unused-components-schema` off. The webhooks section declares the shared `WebhookHeaders`, but the events that use them live in the modules' `asyncapi.webhooks.yaml` fragments, which the bundler merges in.
- Override for `asyncapi.domain-events.yaml`: turns `asyncapi-servers` off, because domain events bind to no server. They go through the outbox or are emitted in-process.

## Relationships

- `shared/contracts/asyncapi.domain-events.yaml`: the target of the `asyncapi-servers: off` override. It is the only section exempt from the server rule.
- `shared/contracts/asyncapi.workers.yaml`: one of the sections this ruleset lints standalone. It declares its own server, `rabbitmqLocal`, beside the queues, so the server rules stay on for it.

## Notes

- `asyncapi-servers` and `asyncapi-channel-servers` are deliberately left on. Each section owns the server its channels bind to, so a channel bound to an undeclared server is a real defect. A section can also be dropped from a bundle together with its server, so there is no second list of servers to keep in step.
- `id` and `defaultContentType` are not named in any rule here, because `spectral:asyncapi` has no rule for either. They are checked only at the bundle level, by `@asyncapi/parser`'s ruleset (`npm run lint:asyncapi`).
- The `files` globs are written as in the file: the webhooks override uses a `../../src/...` path, while the domain-events override uses a bare filename.
