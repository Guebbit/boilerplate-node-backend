---
source: scenarios/access-model.ts
source_sha256: 1dba82e5c6b60d0a558aba5b802638444944537aa198eab5b62a2f778e798214
context_sha256: 2bbb296a546023b8da5bdf438a1da07fba2ec0fc87d93515961675b410bc8c81
generated_at: 2026-12-19T06:00:57.668887+00:00
model: claude-code:claude-sonnet-5-5
---

# scenarios/access-model.ts

## Purpose
Seeds the access model for the demo scenarios: it bootstraps a site (tenant) with its presets and places the seed accounts from `scenarios/accounts.ts` into it as memberships. It is kept apart from `accounts.ts` because this half drives the `access` module, while `accounts.ts` holds only ids and logins, which builds with no module (such as the generated client collections) still read.

## Key elements
- `seedAccessModel(): Promise<void>` is the only export.
  - Calls `accessService.bootstrapAccess('Demo')` to create the site, which returns the tenant.
  - Then, for every name in `PERSONA_NAMES`, creates each membership listed in `personas.accounts[name].memberships`, using `seedMembership(SEED_IDS[name], tenantId | null, scope, role)`.
  - The tenant id (`String(tenant._id)`) is passed when `scope === 'tenant'`. Otherwise `null` is passed.
  - Membership creation runs in parallel through `Promise.all`, and the function resolves to `undefined`.

## Relationships
- `scenarios/accounts.ts`: supplies `SEED_IDS`, which maps each persona name to its account id.
- `scenarios/personas-schema.ts`: supplies `personas` and `PERSONA_NAMES`, which define each account's memberships.
- `src/modules/access/index.ts`: provides `accessService`, used to bootstrap the site.
- `src/modules/access/services/index.ts`: a graph neighbor of this file. The file's content shows no direct import from it.
- `src/modules/access/tests/factories.ts`: provides `seedMembership`, which creates each membership.
- `scenarios/furnished.scenario.ts` and `scenarios/blank.ts` (`seedBlank`): both call `seedAccessModel`, so the two scenarios agree on who the seed accounts are.
- `tests/integration/access.test.ts`: a graph neighbor of this file. The file's content shows no direct interaction with it.

## Notes
- `admin` gets two memberships, site owner and installation operator, because those are two separate jobs. Every other account holds at most one, so each can be logged into and tried on its own.
- A customer has no membership. The role is computed from `verifiedAt` and never granted.
- Each account's memberships come from `personas.generated.yaml`, not from values hard-coded here.
- The site is bootstrapped under the fixed name `'Demo'`.
- See `docs/modules/users.md#demo-accounts`.
