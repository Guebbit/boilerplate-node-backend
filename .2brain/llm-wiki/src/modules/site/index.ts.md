---
source: src/modules/site/index.ts
source_sha256: 80be2d76e56779eabdceb094a26c315e73e187c1d621637a8d8c638218417605
context_sha256: f471b51c8705a92caab4500ccdf38be3be8087de8122d12e78d5359d6098881f
generated_at: 2026-12-14T12:13:12.058516+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/site/index.ts

## Purpose
Public barrel for the Site module. It is the only surface a sibling module may import from this module. It publishes the operator identity that other modules print. The module's wiring (`module.ts`, `config.ts`) is deliberately not exported here.

## Key elements
- `export * from './services'`: the file's only statement. It re-exports everything the services barrel exposes, and that is the module's whole public API.

## Relationships
- `src/modules/site/services/index.ts`: the sole source of this barrel's exports. Whatever it exports is public, and anything it doesn't export stays internal.

## Notes
- The file's doc comment points to `docs/modules/site.md#operator-identity` and to the "published language — the barrel" section of `docs/understand/strategic-ddd.md`.
- To make something public, export it through `./services`. Don't add exports for `module.ts` or `config.ts` here, because the header says a barrel never publishes wiring.
- Sibling modules should import from `src/modules/site` and never from its internal paths.
