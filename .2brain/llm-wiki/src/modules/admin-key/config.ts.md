---
source: src/modules/admin-key/config.ts
source_sha256: 2897bdcbbc502ba7983f66c19811c03c561a38b80c747f40382c3bd90aef04e8
context_sha256: ec7368361eae68f3d00397f0c741bae6945ab814ccf2660c575e16d9852e0b78
generated_at: 2026-12-14T08:10:40.675601+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/admin-key/config.ts

## Purpose
Declares the environment variables the `admin-key` module reads, in one typed place that is checked at boot. The module has a single shared admin key, `NODE_ADMIN_KEY`.

## Key elements
- `adminKeyConfig`: the exported result of `defineConfig({ name: 'admin-key', shape: {...} })`.
- `NODE_ADMIN_KEY`: declared with the `secret(...)` field helper using `minLength: 0`, `minBytes: 32` and `placeholder: 'change-me-dev-admin-key'`.

## Relationships
- Uses `defineConfig` from `src/infrastructure/config/define.ts` and `secret` from `src/infrastructure/config/fields.ts`.
- Its neighbors `module.ts` and `resolver.ts` in `src/modules/admin-key/` are in the same module. The file itself doesn't show how they consume the config.
- `scenarios/accounts.ts` and `src/modules/admin-key/tests/integration/admin-key.test.ts` are also graph neighbors, but nothing in this file shows how they interact with it.

## Notes
- `minLength: 0` is deliberate. An unset key is a supported state: nobody can sign in, and every guarded route answers 401. Boot only rejects a key that is set but too short.
- Generate a key with `openssl rand -hex 32`.
- The module doc points to `docs/modules/admin-key.md#what-it-does`.
