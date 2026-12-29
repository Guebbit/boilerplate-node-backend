---
source: src/modules/site/module.ts
source_sha256: 5de9d025179905b854a58da84a72d46f62b44d694037c7ff49898d64cfe400cc
context_sha256: 789c7471282eb260e3b58ae1c4d881995b6acecf7eabb8d8af0470ad30298cd3
generated_at: 2026-12-29T05:27:12.849237+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/site/module.ts

## Purpose
Manifest entry for the `site` module. It publishes the deployment's operator (provider) identity as `operator` on `GET /config` once the five required `NODE_LEGAL_*` variables are set. The module has no routes and no persistence, and it refuses nothing at boot.

## Key elements
- **Default export**: an object that `satisfies AppModule`, with these fields:
  - `name: 'site'`.
  - `config: [siteConfig.slice]`: registers the module's config slice.
  - `publicConfig()`: calls `operatorIdentityIfSet()`. It resolves to `{ operator }` when an identity is returned, and to `{}` otherwise, so the `operator` member is absent until all five variables are set.
  - `personalData: 'none'`: the module has no collection, because the identity is configuration and not stored data.

## Relationships
- `src/kernel/registry.ts`: supplies the `AppModule` type that the manifest must satisfy (type-only import).
- `src/modules/site/config.ts`: supplies `siteConfig`, whose `slice` is registered in `config`.
- `src/modules/site/services/operator-identity.ts`: supplies `operatorIdentityIfSet`, which `publicConfig` calls to build the `operator` value.
- `src/modules/site/module.yaml`: a sibling module descriptor. This file does not reference it.
- `src/modules/site/tests/unit/operator-identity.test.ts`: tests the operator-identity service this manifest consumes. It does not exercise the manifest directly.

## Notes
- `publicConfig` is declared as a function returning a Promise (`Promise.resolve(...)`) even though it does no async work.
- More detail is in `docs/modules/site.md#operator-identity`.
