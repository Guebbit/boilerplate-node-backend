---
source: scenarios/access-model.ts
generated_at: 2026-12-14T09:49:43.809914+00:00
model: claude-code:claude-sonnet-5-5
---

# scenarios/access-model.ts

## Purpose
Seeds the demo's access model: creates the site (tenant) with its presets and places the seed accounts from `scenarios/accounts.ts` into it as memberships. It is kept separate from `accounts.ts` because this half drives the `access` module, while `accounts.ts` holds only ids and logins that module-free builds (e.g. generated client collections) still need to read.

## Key elements
- `seedAccessModel(): Promise<void>` — the only export.
  - Calls `accessService.bootstrapAccess('Demo')` to create the site, the presets and the tenant.
  - For each name in `PERSONA_NAMES`, reads `personas.accounts[name].memberships` and calls `seedMembership(SEED_IDS[name], tenantIdOrNull, scope, role)` for each entry.
  - A `tenant` scope membership gets `String(tenant._id)`; any other scope gets `null`.
  - Resolves with `undefined` once all memberships are seeded, which run in parallel via `Promise.all`.

## Relationships
- `scenarios/accounts.ts` — supplies `SEED_IDS`, which maps persona names to account ids.
- `scenarios/personas-schema.ts` — supplies `personas` and `PERSONA_NAMES`. The doc comment says each account's memberships are `personas.generated.yaml`'s, and they are read through `personas`.
- `src/modules/access/index.ts` — exports `accessService`, whose `bootstrapAccess` is called.
- `src/modules/access/tests/factories.ts` — supplies `seedMembership`, which creates each membership.
- `scenarios/furnished.scenario.ts` and `scenarios/blank.ts` — the callers. The doc comment says the furnished seed and `seedBlank` both call this function, so the two scenarios agree on who the accounts are.
- `src/modules/access/services/index.ts` and `tests/integration/access.test.ts` — graph neighbors, but this file does not import them directly.

## Notes
- `admin` is both the site's owner and the installation's operator. That is two memberships, because they are two jobs. Every other account holds at most one membership, so each can be logged into and tried on its own.
- A customer holds no membership. The role is computed from `verifiedAt` and never granted.
- The site name `'Demo'` is hardcoded.
- Importing this file pulls in the `access` module and test factories. Module-free builds should use `accounts.ts` instead.
- See `docs/modules/users.md#demo-accounts`.
