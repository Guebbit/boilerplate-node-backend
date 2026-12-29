---
source: src/modules/access/openapi.yaml
source_sha256: 488a07fb1692dcdc40b078d4cf9494cdfaa51697f52883d327bb88e28b148449
context_sha256: 5a92600b18965a6c5505d985912ae3f080a4e64c30a6ef0b1f8ab15b4c80ada0
generated_at: 2026-12-29T06:15:18.571599+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/access/openapi.yaml

## Purpose
OpenAPI 3.1.0 contract for the `access` module (version `0.1.0`). It is components-only (`paths: {}`): `access` has no HTTP routes of its own. It defines the authorization-related schemas, one personal-data section and one error code. The `account` module carries these on `GET /account`, the sign-in answers and the refresh answer. The role list is this module's section of the account data export.

## Key elements
- **`x-personal-data.roles`**: array of `{role: string, scope: tenant|platform}`, with no extra properties. Roles live in a membership row, not on the user document, so `profile` alone doesn't show what an account may do. It exposes scope only, never the tenant id, because this deployment ships one tenant.
- **`x-error-codes.ROLE_MANAGEMENT_REQUIRED`** (403): the caller holds the route's permission but lacks `assign:Role`. This applies when the change would hand out a staff role or change an account that holds one. Staff without it can change customers only. The caller's own account is judged like any other, and an API key never acts on the account that minted it.
- **`components.schemas.Abilities`**: what the caller may do, in CASL packed-rule form (the shape `unpackRules` takes). Required: `tenant`, `platform`, `version`, `grantableRoles`, `secondFactorRequired`. Optional: `tenantId`.
  - `tenant` and `platform`: two separate `PackedRules` lists, never merged. Clients build one ability per scope. Both are published because a client renders tenant and platform screens together.
  - `tenantId`: the tenant the `tenant` rules are about. It is absent for a pure platform operator with no membership.
  - `grantableRoles`: tenant-scope roles the caller may assign through `POST`/`PUT`/`PATCH /users`. They are in the order the generated roles file declares them and are computed by the same rule as the write's `403`/`422`. The list is empty if the caller may grant nothing.
  - `secondFactorRequired`: `true` when the caller holds a staff role that grants nothing yet because no authenticator app is armed. In that case the rules are the account's customer ones.
  - `version`: integer ≥ 1, the permission model's version. It is bumped when the rules change, not when a role does. It is one number for both lists.
- **`components.schemas.PackedRules`**: array of packed-rule tuples `[action, subject, conditions|0, inverted 1|0, fields, reason]`, with trailing absent members omitted. OpenAPI has no tuple type, so each item is an array whose members are `oneOf` string, integer (`0` or `1`) or object.

## Relationships
- `src/modules/access/openapi.root.yaml` and `src/modules/access/module.ts` are the module's other entry points. This file holds the components-only contract.
- `src/modules/account/openapi.yaml` is where `Abilities` and the rules above surface (`GET /account`, sign-in, refresh).
- `src/modules/users/openapi.yaml` holds the `POST`/`PUT`/`PATCH /users` writes. `grantableRoles` and `ROLE_MANAGEMENT_REQUIRED` mirror what those writes accept and refuse.
- `shared/rules/authorization-roles.root.yaml` is the source of the role ordering. The descriptions cite the generated `authorization-roles.generated.yaml` and `authorization-keys.generated.yaml`, the latter for the tenant/platform separation invariant.
- `shared/cases/permission-model-version.cases.yaml` relates to the `version` field. `shared/contracts/spectral.modules.yaml` is the shared module contract lint config.

## Notes
- The client's copy of the abilities has no authority. It only decides what to render, and the server re-evaluates every request. The same applies to `grantableRoles`.
- A request resolves to exactly one scope, but the response answers both. A tenant rule can never satisfy a platform key, or the reverse.
- Most callers have an empty `platform` list. A platform operator is not a super-member and holds no tenant's keys.
