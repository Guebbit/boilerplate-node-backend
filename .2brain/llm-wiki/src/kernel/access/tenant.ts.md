---
source: src/kernel/access/tenant.ts
source_sha256: 4b12518f0ac4e172fa10159fe09608f5f82155082914f2889905e9470294e94b
context_sha256: 08c62cfb896b84062b94f0b79154e0a8cc8b42e4402b21d34d81413191f0773d
generated_at: 2026-12-14T11:02:37.750216+00:00
model: claude-code:claude-sonnet-5-5
---

# src/kernel/access/tenant.ts

## Purpose
Defines the single pinned `_id` of the deployment's one site (tenant) as a constant. It lives in its own file so `permissions.ts` and any modules that also need the id can import it without creating an import cycle.

## Key elements
- `DEPLOYMENT_TENANT_ID` (`'65dd20000000000000000001'`): the fixed site `_id`, in the same format and vintage as the ids in `@scenarios/accounts`. It is read directly by every deployment instead of being looked up at boot.

## Relationships
- `src/kernel/permissions.ts`: the file's own docs name it as a consumer. It uses the id for `anonymousCaller` and `SYSTEM_ACTOR`, and production code addresses the site through it.
- The other listed neighbors (access, account and api-keys services and tests, and `scenarios/webhooks.ts`) are related through the dependency graph. The file's docs only say generally that "modules that also need it" import it.

## Notes
- The name says "deployment", not "demo", on purpose. Production code uses it, and a `DEMO_` prefix would describe the one scenario that is absent in production.
- The model is one site per database, like Django's `SITE_ID`. The id is fixed at build time instead of being resolved at boot.
- A module that stores the site row must set this id on INSERT only. The id then survives reseeds: `emptyDatabase()` (never `dropDatabase()`) leaves the row in place, and even a from-empty reseed recreates the same id instead of minting a new one.
