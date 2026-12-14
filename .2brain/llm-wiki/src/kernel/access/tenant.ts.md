---
source: src/kernel/access/tenant.ts
source_sha256: 4b12518f0ac4e172fa10159fe09608f5f82155082914f2889905e9470294e94b
context_sha256: 5012dccade11569018cda08eb7d3d60bb7cb0531e55ffddaee223f64c7a798f1
generated_at: 2026-12-14T08:07:20.880243+00:00
model: claude-code:claude-sonnet-5-5
---

# src/kernel/access/tenant.ts

## Purpose
Defines the single constant that holds the one site's pinned `_id`. It lives in its own file so `permissions.ts` and any modules that also need the id can import it without creating an import cycle.

## Key elements
- `DEPLOYMENT_TENANT_ID` (`'65dd20000000000000000001'`): the fixed site `_id`, in the same format and vintage as `@scenarios/accounts`'s ids.

## Relationships
- `src/kernel/permissions.ts`: the file's doc comment names it as a consumer, for `anonymousCaller` and `SYSTEM_ACTOR`. This is the cycle-avoidance case the file exists for.
- `src/modules/admin-key/resolver.ts`, `tests/support/http.ts` and `tests/unit/kernel/tenant-caller.test.ts` are graph neighbors. The file content doesn't show how they use the constant.

## Notes
- The name refers to the deployment, not the demo. Production code addresses the site through this constant, so a `DEMO_` prefix would describe a scenario that is absent in production.
- The id is fixed at build time and is not looked up at boot. This relies on one site per database, like Django's `SITE_ID`.
- A module that stores the site row sets this id on INSERT only, so the id survives reseeds. `emptyDatabase()` (never `dropDatabase()`) leaves the row in place, and a from-empty reseed recreates the same id.
