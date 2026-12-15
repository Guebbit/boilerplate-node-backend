---
source: src/modules/site/module.ts
source_sha256: 5de9d025179905b854a58da84a72d46f62b44d694037c7ff49898d64cfe400cc
context_sha256: a851a683591b13de132e07a40801b8f12e5b77adaa8abb603556a90c150d7ef6
generated_at: 2026-12-14T12:13:17.844574+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/site/module.ts

## Purpose
Manifest entry for the `site` module. It publishes the operator (provider) identity of the deployment as an `operator` member of `GET /config`, once the deployment has set the five required `NODE_LEGAL_*` variables. The module has no routes and no persistence, and it refuses nothing at boot.

## Key elements
- **default export** is an object that `satisfies AppModule`, with these fields:
  - `name: 'site'`.
  - `config: [siteConfig.slice]` contributes the module's config slice.
  - `publicConfig()` calls `operatorIdentityIfSet()`. It resolves to `{ operator }` when an identity is returned, and to `{}` otherwise. It returns a `Promise` but does no async work.
  - `personalData: 'none'` declares that the module has no collection, because the identity is configuration and not stored data.

## Relationships
- `src/kernel/registry.ts`: supplies the `AppModule` type that this manifest must satisfy.
- `src/modules/site/config.ts`: supplies `siteConfig`, whose `slice` is registered under `config`.
- `src/modules/site/services/operator-identity.ts`: supplies `operatorIdentityIfSet`, which `publicConfig` uses to get the identity. Its behavior is covered by `src/modules/site/tests/unit/operator-identity.test.ts`.
- `src/modules/users/module.ts` is a neighboring module and presumably follows the same manifest shape. This file does not reference it directly.

## Notes
- The `operator` member is absent from `GET /config` until all five variables are set. Partial configuration does not fail startup.
- Further documentation is at `docs/modules/site.md#operator-identity`.
