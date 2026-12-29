---
source: src/modules/admin-key/config.ts
source_sha256: 2897bdcbbc502ba7983f66c19811c03c561a38b80c747f40382c3bd90aef04e8
context_sha256: 283d8cde8f46c4f711174436cf58606a2998f73a904e4f774b65b64706b0117e
generated_at: 2026-12-29T05:25:49.841157+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/admin-key/config.ts

## Purpose
Declares the environment variables the `admin-key` module reads: a single shared admin key, `NODE_ADMIN_KEY`. The declaration is typed and checked at boot. The module's own documentation describes the variable as the one shared admin key.

## Key elements
- `adminKeyConfig`: the exported result of `defineConfig({ name: 'admin-key', shape: {...} })`.
- `NODE_ADMIN_KEY`: declared with `secret({ minLength: 0, minBytes: 32, placeholder: 'change-me-dev-admin-key' })`.

## Relationships
- `src/infrastructure/config/define.ts`: provides `defineConfig`, which builds the module's config from a name and a shape.
- `src/infrastructure/config/fields.ts`: provides the `secret` field builder used for `NODE_ADMIN_KEY`.
- `src/modules/admin-key/module.ts` and `src/modules/admin-key/resolver.ts`: sibling files in the same module. They are the likely consumers of `adminKeyConfig`, but this file doesn't show how they use it.
- `src/modules/admin-key/tests/integration/admin-key.test.ts`: the module's integration test.

## Notes
- `minLength: 0` is deliberate. An unset key is a supported state: nobody can sign in, and every guarded route answers 401.
- Boot refuses a key only if it is set and too short. The `minBytes: 32` option sets the size floor.
- To generate a key, run `openssl rand -hex 32`.
- The placeholder `change-me-dev-admin-key` is a development placeholder value, as its name suggests.
