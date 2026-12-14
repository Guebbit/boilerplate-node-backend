---
source: scripts/contracts/asyncapi-webhook-events.ts
source_sha256: 8952505a93c26c4e40671fde277b779e9f70455d2e29c5d84a2fe2b9c5b5baa1
context_sha256: 5da51d846306f3eba76f761ee08b3c31e41b487260ebfe91ae88e0872c2237e3
generated_at: 2026-12-14T07:08:46.414081+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/contracts/asyncapi-webhook-events.ts

## Purpose

Exposes the webhook events that individual modules own. Each module that fires a public webhook ships an `asyncapi.webhooks.yaml` fragment. The bundler merges these fragments into the AsyncAPI `webhooks` section only. A deployment without the `webhooks` module therefore carries none of them, and a deployment without `orders` carries no `order.*` channel. The file is a thin, webhook-specific layer over the generic merge logic in `./asyncapi-section-fragments`.

## Key elements

- `webhookEventFragments()` returns the absolute paths of every module's webhook-event fragment, sorted alphabetically. It calls `sectionFragments('webhooks')`. The section name is held in the private constant `WEBHOOKS_SECTION`.
- `webhookEventNames()` returns the name of every webhook event any module ships, which are the channel keys of each fragment. For each fragment it reads the file synchronously, parses it with `yaml`'s `parse`, and takes `Object.keys(channels ?? {})`. Names come out in fragment order, then channel order within each fragment. Its doc comment says each event name appears once.

## Relationships

- **`./asyncapi-section-fragments`** supplies `sectionFragments`, which discovers the fragments on disk. This file only fixes the section to `webhooks`.
- **`openapi-bundle.ts`** is a graph neighbor. The doc comment on `webhookEventNames` says the REST contract fills a subscription's `eventTypes` enum from this list rather than copying it. This file does not import the bundle.
- **`tests/unit/scripts/contracts/asyncapi-webhook-events.test.ts`** is the unit test for this module.
- **`tests/unit/scripts/mutation/ci/waves.test.ts`** is also a graph neighbor. Nothing in this file shows how the two are connected.

## Notes

- Fragments are plain YAML. The inline comment says no custom tags are expected, so the result is cast to `{ channels?: object }` with no validation. A fragment with no `channels` key contributes no names.
- Design rationale is referenced in the file's `@see` tag, which points to the `module-owned-webhook-events` section of a contract-fragmentation doc under `docs/build/`. That doc is not part of this repository, so the pointer may be stale. See `scripts/contracts/fragments.ts` for related fragment handling.
