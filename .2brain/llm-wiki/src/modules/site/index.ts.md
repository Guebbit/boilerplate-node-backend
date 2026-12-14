---
source: src/modules/site/index.ts
source_sha256: 80be2d76e56779eabdceb094a26c315e73e187c1d621637a8d8c638218417605
context_sha256: f471b51c8705a92caab4500ccdf38be3be8087de8122d12e78d5359d6098881f
generated_at: 2026-12-14T08:19:57.739634+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/site/index.ts

## Purpose
Public barrel for the Site module. It is the only surface that sibling modules may import from. It publishes the operator identity that other modules print. The module's wiring (`module.ts`, `config.ts`) is deliberately not exported here.

## Key elements
- `export * from './services'`: re-exports everything the `./services` module exposes. This is the module's whole published API.

## Relationships
- `src/modules/site/services/index.ts`: the only dependency, resolved through the `./services` import. Whatever that file exports becomes public through this barrel.

## Notes
- The file itself defines no logic, so changes to the public API are made in the `./services` module, not here.
- Wiring files (`module.ts`, `config.ts`) are intentionally kept out of the barrel. Don't add them here.
- The doc comment links to `docs/modules/site.md#operator-identity` and to the "published language — the barrel" section of `docs/understand/strategic-ddd.md`, which explain the import rule.
