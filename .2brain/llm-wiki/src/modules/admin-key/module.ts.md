---
source: src/modules/admin-key/module.ts
source_sha256: 007b512fe1fb3aace5dff008ab3af49aacf160fa2f0ea7afa050741fbfee1e66
context_sha256: 757548e85a7e7b2f69f9cd8eeb73a491c0c1877176b786989d0120a54ea09e2c
generated_at: 2026-12-14T08:10:52.613604+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/admin-key/module.ts

## Purpose
Manifest entry for the `admin-key` module, the "empty tier's" only sign-in. When `NODE_ADMIN_KEY` is set, a bearer token equal to it is treated as the admin. When unset, the module does nothing. A fork that adds a real sign-in module (`account`) must remove this one, or the kernel refuses to start with two.

## Key elements
- **Default export**: an object that `satisfies AppModule` with:
  - `name: 'admin-key'`
  - `mounts`: mounts the `router` from `./routes` at `/admin-key`.
  - `config`: `[adminKeyConfig.slice]`, which contributes this module's config slice.
  - `personalData: 'none'`: the key is a single shared secret, not a person, so nothing is part of anyone's export.
  - `onRegistered`: if `adminKeyConfig().NODE_ADMIN_KEY` is truthy, calls `registerAuthResolver(adminKeyResolver)`.

## Relationships
- `@kernel/registry`: provides the `AppModule` type that the manifest must satisfy.
- `@kernel/authentication`: provides `registerAuthResolver`, which is used to install the module's resolver.
- `./config`: provides `adminKeyConfig`, whose `.slice` is registered and which is read to check `NODE_ADMIN_KEY`.
- `./resolver`: provides `adminKeyResolver`, the auth resolver registered conditionally.
- `./routes`: provides `router`, mounted at `/admin-key`.

## Notes
- The auth resolver is only registered when `NODE_ADMIN_KEY` is set. The routes are mounted and the config slice is declared regardless.
- The module header points to `docs/modules/admin-key.md#what-it-does` for details.
