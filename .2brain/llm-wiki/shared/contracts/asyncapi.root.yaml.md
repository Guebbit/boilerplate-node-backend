---
source: shared/contracts/asyncapi.root.yaml
source_sha256: b4aeae2525ab7c67c5f4433701682403048020e9572882b7ba8525cc89ea82ae
context_sha256: 23f2c4a8558428e72389418f814ab7d0b47689672ffdb38a0a8239fd5d304c9a
generated_at: 2026-12-14T07:30:09.147102+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/contracts/asyncapi.root.yaml

## Purpose
The preamble of the service's AsyncAPI 3.0.0 contract. It holds the facts about the service itself (document id, `info` prose, tags, default content type) so that domain modules don't restate them. It contains no channels or servers; those are owned by the sections that implement the events.

## Key elements
- `asyncapi: 3.0.0`: the spec version.
- `id: 'urn:boilerplate-node-backend:asyncapi:contracts'`: the application identifier. Both bundles carry it, since they describe one backend and one of them is partial.
- `info`: title ("Boilerplate Node Backend Async Contracts"), an alpha version, contact, AGPL-3.0 license, and a description stating that every channel is implemented in the backend runtime.
- `tags`: a single `implemented` tag, for contracts already implemented in the backend runtime.
- `defaultContentType: application/json`.

## Relationships
- `asyncapi.workers.yaml` sits beside this file and owns the channels for queues that no domain owns. It also declares the `rabbitmqLocal` server.
- Domain channels are owned by per-module documents, not by this file. The observability module declares the `sseLocal` server. The `asyncapi.domain-events.yaml` neighbor is a related section, and this file doesn't say how it is wired.
- The bundler merges the sections into this preamble to produce the full contract and a public bundle. The public bundle is the sections an API client shares, so it leaves out the broker server.
- `spectral.asyncapi.modules.yaml` and `spectral.asyncapi.names.yaml` are lint rulesets in the same directory. This file's content doesn't say which rules apply to it.

## Notes
- It is not a valid standalone AsyncAPI document, because a valid one needs `channels` and this has none until the bundler merges the sections in. Module documents are valid on their own and are linted that way.
- Servers live with the channels bound to them. That is what lets the public bundle avoid advertising a broker that clients can't open.
- The version is alpha (SemVer `0.y.z`), matching the OpenAPI counterpart. The breaking-change check ignores the `info.version` field.
