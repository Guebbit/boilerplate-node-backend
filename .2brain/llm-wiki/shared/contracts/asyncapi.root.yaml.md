---
source: shared/contracts/asyncapi.root.yaml
source_sha256: b4aeae2525ab7c67c5f4433701682403048020e9572882b7ba8525cc89ea82ae
context_sha256: eed373c2e92829b3044356bf4ff334d0fe96adea861c42a1fbd27d589978f56f
generated_at: 2026-12-29T05:57:52.555063+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/contracts/asyncapi.root.yaml

## Purpose
The service-level preamble of the AsyncAPI contract. It declares the facts about the backend as a whole (AsyncAPI version, application `id`, `info`, tags, default content type) once, instead of having each module restate them. It is the async twin of `openapi.root.yaml`.

## Key elements
- `asyncapi: 3.0.0`: the spec version.
- `id: 'urn:boilerplate-node-backend:asyncapi:contracts'`: the application identifier. Both the full and public bundles carry it, since they describe one backend and one of them describes only part of it.
- `info`: title ("Boilerplate Node Backend Async Contracts"), version `0.1.0`, contact, AGPL-3.0 license, and a description saying every listed channel is implemented in the runtime.
- `info.tags`: a single `implemented` tag ("Contracts already implemented in the backend runtime").
- `defaultContentType: application/json`.

## Relationships
- It is a preamble that the bundler merges with the section documents. Those are module fragments at `src/modules/<name>/asyncapi.yaml` and `asyncapi.workers.yaml` beside this file. `shared/contracts/asyncapi.domain-events.yaml` sits in the same contracts area as one of these channel-owning contributors.
- The bundler produces `asyncapi.public.yaml`, the sections an API client shares.
- `openapi.root.yaml` is its parallel. Both use the same `0.1.0` version as every module fragment.

## Notes
- It holds no channels and no servers. Channels belong to the module or section that owns the events. A server travels with the channels bound to it: `sseLocal` is declared in the observability module and `rabbitmqLocal` in `asyncapi.workers.yaml`. This keeps the public bundle from advertising a broker that clients cannot reach.
- It is not a valid standalone AsyncAPI document, because `channels` is absent until the bundler merges the sections in. The module documents are valid alone and are linted that way.
- The version is alpha (`0.y.z`, SemVer §4). The breaking-change check ignores the `info.version` field.
