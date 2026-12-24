---
source: src/modules/admin-key/module.ts
source_sha256: 007b512fe1fb3aace5dff008ab3af49aacf160fa2f0ea7afa050741fbfee1e66
context_sha256: 757548e85a7e7b2f69f9cd8eeb73a491c0c1877176b786989d0120a54ea09e2c
generated_at: 2026-12-24T23:33:04.496787+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/admin-key/module.ts

## Purpose
Manifest entry for the `admin-key` module, the empty tier's only sign-in. When `NODE_ADMIN_KEY` is set, a bearer token equal to it authenticates as the admin. When it is unset, the module does nothing. A fork that adds a real sign-in module (`account`) must remove this one, or the kernel refuses to start with two.

## Key elements
- **Default export** (`satisfies AppModule`): the module's manifest, with these fields:
  - `name: 'admin-key'`
  - `mounts`: mounts the `router` from `./routes` at `/admin-key`.
  - `config`: `[adminKeyConfig.slice]`, which contributes the module's config slice.
  - `personalData: 'none'`: the key is one shared secret, not a person, so nothing here belongs in anyone's export.
  - `onRegistered`: registers `adminKeyResolver` through `registerAuthResolver` only if `adminKeyConfig().NODE_ADMIN_KEY` is truthy.

## Relationships
- `@kernel/registry`: supplies the `AppModule` type that the manifest must satisfy.
- `@kernel/authentication`: supplies `registerAuthResolver`, which `onRegistered` calls to plug in the resolver.
- `./config`: supplies `adminKeyConfig`. Its `.slice` is declared in the manifest, and calling it reads `NODE_ADMIN_KEY`.
- `./resolver`: supplies `adminKeyResolver`, the auth resolver that gets registered.
- `./routes`: supplies `router`, which is mounted at `/admin-key`.
- `openapi.yaml`: sits next to this module as its API spec. This file doesn't reference it directly.

## Notes
- The resolver is registered conditionally. Routes are still mounted under `/admin-key` and the config slice is still declared when the key is unset. Only the auth resolver registration is skipped.
- The module's doc comment points to `docs/modules/admin-key.md#what-it-does`.
