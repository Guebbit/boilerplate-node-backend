---
source: src/modules/site/module.ts
source_sha256: 5de9d025179905b854a58da84a72d46f62b44d694037c7ff49898d64cfe400cc
context_sha256: d46c3536365c11f7cbfd751e1efa97e5dc69aee8e4f093674a9a5cdd72ca41e8
generated_at: 2026-12-14T08:20:02.374312+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/site/module.ts

## Purpose
Manifest entry for the `site` module. It publishes the deployment's operator (provider) identity as the `operator` member of `GET /config` once the five required `NODE_LEGAL_*` variables are set. The module has no routes and no persistence, and it refuses nothing at boot.

## Key elements
- **Default export** (`satisfies AppModule`): the module manifest.
  - `name: 'site'`
  - `config: [siteConfig.slice]`: contributes the module's config slice.
  - `publicConfig`: async function that calls `operatorIdentityIfSet()`. It returns `{ operator }` if an identity is set, otherwise `{}` (no `operator` member).
  - `personalData: 'none'`: the module owns no collection, because the identity is configuration rather than stored data.

## Relationships
- `src/kernel/registry.ts`: supplies the `AppModule` type that the manifest must satisfy.
- `src/modules/site/config.ts`: supplies `siteConfig`, whose `slice` is registered in `config`.
- `src/modules/site/services/operator-identity.ts`: supplies `operatorIdentityIfSet`, which `publicConfig` calls to get the identity.
- `src/modules/site/tests/unit/operator-identity.test.ts`: tests the operator-identity service used here. It does not exercise this file directly.
- `src/modules/site/openapi.yaml`: the module's API spec, a documentation neighbor. This file does not import it.

## Notes
- `operator` is omitted entirely, not set to null, until all five variables are configured.
- The module doc points to `docs/modules/site.md#operator-identity` for more detail.
