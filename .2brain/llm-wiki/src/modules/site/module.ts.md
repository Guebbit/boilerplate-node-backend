---
source: src/modules/site/module.ts
source_sha256: 5de9d025179905b854a58da84a72d46f62b44d694037c7ff49898d64cfe400cc
context_sha256: 68cd8fce8c916167dda59ebe7ca3861eabff0a40adc6e8bcce65a19a33268a43
generated_at: 2026-12-24T04:29:32.711319+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/site/module.ts

## Purpose
Manifest entry for the `site` module. It publishes the deployment's operator (provider) identity as `operator` on `GET /config`, once the deployment has set the five required `NODE_LEGAL_*` variables. The module has no routes and no persistence, and it refuses nothing at boot.

## Key elements
- **Default export** – an object that `satisfies AppModule` with:
  - `name: 'site'`.
  - `config: [siteConfig.slice]` – registers the module's config slice.
  - `publicConfig()` – calls `operatorIdentityIfSet()` and resolves to `{ operator }` if an identity is returned, otherwise `{}`. The `operator` member is absent until all five variables are set.
  - `personalData: 'none'` – declares that the module has no collection, because the identity is configuration and not stored data.

## Relationships
- `src/kernel/registry.ts` – supplies the `AppModule` type that the manifest must satisfy (type-only import).
- `src/modules/site/config.ts` – supplies `siteConfig`, whose `slice` is contributed as this module's config.
- `src/modules/site/services/operator-identity.ts` – supplies `operatorIdentityIfSet()`, which decides whether an operator identity exists and returns it.
- `src/modules/site/tests/unit/operator-identity.test.ts` – a unit test for the operator-identity service this module relies on. It does not test this file directly.

## Notes
- `publicConfig` is async only in its signature (it wraps its result in `Promise.resolve`). The lookup itself is synchronous.
- Further documentation is referenced at `docs/modules/site.md#operator-identity`.
