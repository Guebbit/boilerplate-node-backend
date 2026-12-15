---
source: scripts/contracts/asyncapi-webhook-events.ts
source_sha256: 8952505a93c26c4e40671fde277b779e9f70455d2e29c5d84a2fe2b9c5b5baa1
context_sha256: 5da51d846306f3eba76f761ee08b3c31e41b487260ebfe91ae88e0872c2237e3
generated_at: 2026-12-14T09:58:16.053045+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/contracts/asyncapi-webhook-events.ts

## Purpose
Locates the per-module `asyncapi.webhooks.yaml` fragments that each module owning a public webhook ships, and extracts the event names they define. The bundler merges these fragments into the `webhooks` section only. A deployment without `webhooks` therefore carries none of them, and one without `orders` carries no `order.*` channel. This keeps a module's contract leaving with the module, as on the OpenAPI side. The source header points to `scripts/contracts/fragments.ts`'s sibling docs for background on module-owned webhook events.

## Key elements
- `webhookEventFragments()` returns the absolute paths of every module's webhook-event fragment, sorted alphabetically. It delegates to `sectionFragments('webhooks')`.
- `webhookEventNames()` reads each fragment from disk, parses it with `yaml`'s `parse`, and returns the keys of its `channels` object. Fragment order is kept, then channel order within each fragment. A fragment with no `channels` contributes nothing.
- `WEBHOOKS_SECTION` (private constant `'webhooks'`) is the AsyncAPI section these fragments belong to.

## Relationships
- Depends on `./asyncapi-section-fragments`, which does the generic fragment discovery and merge. This file only fixes the section name to `webhooks`.
- `webhookEventNames()` exists so the REST contract can fill the subscription `eventTypes` enum from it instead of copying the list. `openapi-bundle.ts` is the neighbor that sits on that side.
- Covered by `tests/unit/scripts/contracts/asyncapi-webhook-events.test.ts`.
- `tests/unit/scripts/mutation/ci/waves.test.ts` is also a graph neighbor. Nothing in this file shows how the two interact.

## Notes
- The returned event names are not de-duplicated across fragments, even though the doc comment says "each event name once". That holds only if channel keys are unique across modules.
- The `yaml` parse result is cast to `{ channels?: object }` with no validation, and there are no custom YAML tags.
- Files are read synchronously with `readFileSync`.
