---
source: src/kernel/access/tenant.ts
source_sha256: 4b12518f0ac4e172fa10159fe09608f5f82155082914f2889905e9470294e94b
context_sha256: 6b99dda1f31e931afc0cb58be09dbd19b7e12ea0e09eca522a43719ac0582f0c
generated_at: 2026-12-24T23:47:39.382572+00:00
model: claude-code:claude-sonnet-5-5
---

# src/kernel/access/tenant.ts

## Purpose
Defines the single pinned `_id` of the one site (tenant) in a deployment. It lives in its own file so that `permissions.ts` and the modules that also need the id can import it without creating a dependency cycle.

## Key elements
- `DEPLOYMENT_TENANT_ID` — a string constant, `'65dd20000000000000000001'`. It has the same format and vintage as the ids in `@scenarios/accounts`. It is the only export.

## Relationships
The file's own doc comment says production code addresses the site through this constant in `permissions.ts` (`anonymousCaller`, `SYSTEM_ACTOR`). It also says other modules import the id from here. The file has no imports of its own, which is what keeps it cycle-free. The graph lists the following as related neighbors:
- `src/kernel/permissions.ts`
- the access services (`grants.ts`, `memberships.ts`, `protection.ts`)
- the account modules (`roles.ts`, `two-factor-enrollment.ts`, `auth-context.ts`, `listing.ts`)
- the scenario files (`api-keys.ts`, `personal-tokens.ts`, `webhooks.ts`)
- the access and account tests

## Notes
- The name refers to the deployment, not the demo. Production code uses it, so a `DEMO_` prefix would be misleading.
- The id is fixed at build time instead of being looked up at boot. This works because there is one site per database, like Django's `SITE_ID`.
- A module that stores the site row sets this id on INSERT only. The id therefore survives reseeds. `emptyDatabase()` (never `dropDatabase()`) leaves the row in place, and a from-empty reseed recreates the same id.
