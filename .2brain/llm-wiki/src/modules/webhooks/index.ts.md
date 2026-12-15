---
source: src/modules/webhooks/index.ts
source_sha256: e66c7ae21803e2c1d5d112f4711f58d7f6a9655199d853ac8800d229882bcd41
context_sha256: 918efa066cdd77cf50793b5a16020c5980bd5898a8f0ee5b5bff0eaa0903898b
generated_at: 2026-12-14T12:36:40.248504+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/webhooks/index.ts

## Purpose
Public barrel for the webhooks module. It is the only surface sibling modules may import from. It re-exports the module's services, domain, events, and model types, and nothing else.

## Key elements
- `export * from './services'`: re-exports the service layer.
- `export * from './domain'`: re-exports the domain layer.
- `export * from './events'`: re-exports the module's event definitions.
- `export type * from './model'`: re-exports the model as types only, with no runtime values.

## Relationships
- `src/modules/webhooks/services/index.ts`, `src/modules/webhooks/domain/index.ts`, `src/modules/webhooks/events.ts`: re-exported in full, so their public exports become the module's public API.
- `src/modules/webhooks/model.ts`: re-exported as types only.

## Notes
- The header comment says `module.ts` declares the domain-event subscription and the queue consumer on its own manifest entry. Neither runs at import time, so importing this barrel does not start them.
- The header says `secrets.ts` is deliberately internal. Signing and encrypting a delivery secret is the module's own business, and siblings must not call it. Neither `module.ts` nor `secrets.ts` is re-exported here.
- To expose something new to siblings, it has to be exported through one of the re-exported files. Don't import module internals directly from outside.
- The header points to `docs/understand/strategic-ddd.md#_5-published-language-—-the-barrel` for the rationale.
