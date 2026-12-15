---
source: shared/contracts/asyncapi.root.yaml
source_sha256: b4aeae2525ab7c67c5f4433701682403048020e9572882b7ba8525cc89ea82ae
context_sha256: bacc12f49d89c91d5c07b6d9d8638326744cbcfb4e59861c6d4fd7711b9d15b7
generated_at: 2026-12-14T10:19:51.810665+00:00
model: claude-code:claude-sonnet-5-5
---

# shared/contracts/asyncapi.root.yaml

## Purpose

The preamble of the service's AsyncAPI contract. It holds the facts about the service as a whole (spec version, application `id`, `info` prose, tags, default content type) and deliberately holds no channels. It is the async twin of `openapi.root.yaml`. A bundler merges it with the per-domain sections to produce the full contract and a public one.

## Key elements

- `asyncapi: 3.0.0`: the AsyncAPI spec version.
- `id: 'urn:boilerplate-node-backend:asyncapi:contracts'`: the application identifier. Both bundles carry it because they describe the same backend, one of them partially.
- `info`: title ("Boilerplate Node Backend Async Contracts"), version `0.1.0`, contact, AGPL-3.0 license, and a description of the real-time/event-driven flows.
- `info.tags`: a single tag, `implemented`, meaning the contract is already implemented in the backend runtime.
- `defaultContentType: application/json`.

## Relationships

- `asyncapi.workers.yaml` sits beside this file and owns the channels for queues no domain owns. It also declares the `rabbitmqLocal` server.
- `asyncapi.domain-events.yaml` is a neighboring contract fragment. This file does not reference it directly. The header says domain channels live in per-module documents rather than here.
- The bundler merges these sections into the full contract and into a public one, the sections an API client shares.

## Notes

- Not a standalone valid AsyncAPI document, because it has no `channels` until the bundler merges the sections in. Module documents, by contrast, are valid on their own and are linted that way.
- Servers are intentionally absent. A server travels with the channels bound to it, so the public bundle doesn't advertise a broker that clients can't open.
- The version `0.1.0` matches `openapi.root.yaml` and every module fragment. It is alpha (SemVer `0.y.z`), and the breaking-change check ignores this field.
