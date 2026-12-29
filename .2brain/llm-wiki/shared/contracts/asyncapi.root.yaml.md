---
source: shared/contracts/asyncapi.root.yaml
source_sha256: b4aeae2525ab7c67c5f4433701682403048020e9572882b7ba8525cc89ea82ae
context_sha256: e4516781717ce472b14a8f22b7419378d018ffe56acdeb172ca2efa572d9adc5
generated_at: 2026-12-29T05:10:55.294971+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/contracts/asyncapi.root.yaml

## Purpose
The preamble of the service's AsyncAPI contract. It declares the facts about the service itself (spec version, application `id`, `info` prose, tags, default content type) once, so no domain module has to restate them. It is the async twin of `openapi.root.yaml`.

## Key elements
- `asyncapi: 3.0.0`: the AsyncAPI spec version.
- `id: 'urn:boilerplate-node-backend:asyncapi:contracts'`: the application identifier. Both bundles carry it, because they describe one backend and one of them describes it only in part.
- `info`: title ("Boilerplate Node Backend Async Contracts"), version `0.1.0`, contact, AGPL-3.0 license and a description of the real-time/event-driven flows.
- `tags`: a single `implemented` tag, meaning the contract is already implemented in the backend runtime.
- `defaultContentType: application/json`.

## Relationships
- It is merged with the section documents by the bundler. The sections are the per-module `src/modules/<name>/asyncapi.yaml` files and `asyncapi.workers.yaml`, which sits beside this file.
- Domain events live in the sibling `asyncapi.domain-events.yaml`, not here. This file has no channels.
- `spectral.asyncapi.modules.yaml` and `spectral.asyncapi.names.yaml` are the Spectral lint rulesets for the AsyncAPI contracts. Their rules are not visible from this file.

## Notes
- This file has no channels and no servers. It is not a valid standalone AsyncAPI document until the bundler merges the sections in. The module documents, by contrast, are valid on their own and are linted that way.
- Servers belong to the sections that own the channels bound to them. `sseLocal` is declared in the observability module and `rabbitmqLocal` in `asyncapi.workers.yaml`. This lets the bundler produce `asyncapi.public.yaml` (the sections an API client shares) without advertising a broker that clients cannot reach.
- The version `0.1.0` matches `openapi.root.yaml` and every module fragment. It is alpha, following SemVer `0.y.z`. The breaking-change check ignores this field.
