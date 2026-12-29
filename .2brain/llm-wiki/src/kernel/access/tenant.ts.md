---
source: src/kernel/access/tenant.ts
source_sha256: 4b12518f0ac4e172fa10159fe09608f5f82155082914f2889905e9470294e94b
context_sha256: 5bd72fc4cbad5bc3245036b130f0d85541ea96c08f7121499f5b06fac8dc2da3
generated_at: 2026-12-29T06:13:26.682368+00:00
model: claude-code:claude-sonnet-5-5
---

# src/kernel/access/tenant.ts

## Purpose
Defines the single constant that holds the one site's pinned `_id`. It lives in its own file so `permissions.ts` and the modules that also need the id can import it without creating a dependency cycle.

## Key elements
- `DEPLOYMENT_TENANT_ID` (`'65dd20000000000000000001'`): the fixed `_id` of the deployment's one site. It uses the same format and vintage as `@scenarios/accounts`'s ids.

## Relationships
- `src/kernel/permissions.ts`: the file's doc comments name it as a production consumer. It uses the id for `anonymousCaller` and `SYSTEM_ACTOR`.
- The other neighbors (access services, account modules, and various tests) are not described in this file. They are presumably consumers of the constant, but this file's content doesn't confirm that.

## Notes
- The name refers to the deployment rather than the demo. Production code uses it, and a `DEMO_` prefix would name a scenario that is absent in production.
- The id is fixed at build time instead of being looked up at boot. This follows the Django `SITE_ID` pattern and relies on there being one site per database.
- A module that stores the site row should set this id on INSERT only. The id then survives reseeds. `emptyDatabase()` (never `dropDatabase()`) leaves the row in place, and a from-empty reseed recreates the same id.
