---
source: src/modules/admin-key/module.ts
source_sha256: 007b512fe1fb3aace5dff008ab3af49aacf160fa2f0ea7afa050741fbfee1e66
context_sha256: 1ec66cc5fe717d88c23ee4ee88f4f54368ac64e7bc837d3ef449f41b27540198
generated_at: 2026-12-29T05:25:59.389629+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/admin-key/module.ts

## Purpose
Manifest entry for the `admin-key` module, the "empty tier's" only sign-in. When the `NODE_ADMIN_KEY` config value is set, a bearer token equal to it authenticates as the admin. When it is unset, the module does nothing. A fork that adds a real sign-in module (`account`) must remove this one, or the kernel refuses to start with two.

## Key elements
- **Default export** (`satisfies AppModule`): the module's manifest, with these fields:
  - `name: 'admin-key'`
  - `mounts`: mounts the `router` from `./routes` at `/admin-key`.
  - `config`: contributes `adminKeyConfig.slice` to the config.
  - `personalData: 'none'`: the key is one shared secret, not a person, so nothing here belongs to anyone's export.
  - `onRegistered`: calls `registerAuthResolver(adminKeyResolver)` only if `adminKeyConfig().NODE_ADMIN_KEY` is truthy.

## Relationships
- `@kernel/registry`: supplies the `AppModule` type that the manifest must satisfy.
- `@kernel/authentication`: supplies `registerAuthResolver`, which installs the module's resolver.
- `./config`: supplies `adminKeyConfig`, which provides the config slice and the `NODE_ADMIN_KEY` value.
- `./resolver`: supplies `adminKeyResolver`, the bearer-token check that gets registered.
- `./routes`: supplies the `router` mounted at `/admin-key`.
- `shared/contracts/openapi.root.yaml` and `README.md` are related through the dependency graph. This file does not reference them directly.

## Notes
- The auth resolver is registered only when `NODE_ADMIN_KEY` is set. The routes and config slice are declared regardless.
- The header comment points to `docs/modules/admin-key.md#what-it-does` for more detail.
