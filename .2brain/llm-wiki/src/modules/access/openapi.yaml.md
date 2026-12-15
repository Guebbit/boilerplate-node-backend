---
source: src/modules/access/openapi.yaml
source_sha256: 1ac3b6a23c934d2091558ac3ebc8b24c8c7413a662953844bffb849a487e8d42
context_sha256: 8ff510b638494fed26e15330fb1acfaca7b1fa27beccbe7e872f3d2ec7d21042
generated_at: 2026-12-14T11:06:57.255962+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/access/openapi.yaml

## Purpose
OpenAPI 3.1.0 contract for the `access` module (version `0.1.0`). It is components-only (`paths: {}`): `access` exposes no HTTP routes. Its schemas describe the caller's permissions, and `account` carries them on `GET /account`, the sign-in answers and the refresh answer. The file also declares this module's personal-data rules.

## Key elements
- **`x-personal-data.roles`**: this module's section of the account data export. It is an array of `{role, scope}` objects with no extra properties. `scope` is `tenant` or `platform`. The tenant id is left out on purpose, because the deployment ships one tenant. It exists because a role lives in a membership row, not on the user document, so `profile` alone does not show what an account may do.
- **`Abilities`**: what the caller may do, in CASL packed-rule form. Required fields:
  - `tenant` and `platform`: two separate `PackedRules` lists. A client builds one ability per scope and asks the one that owns the subject.
  - `version`: integer ≥ 1. It is the permission model's version, bumped when the rules change, not when a role does. Clients use it to invalidate their cache.
  - `grantableRoles`: the tenant-scope roles the caller may assign through `POST`/`PUT`/`PATCH /users`. They follow a declared role order and use the same rule as the write's `403`/`422`.
  - `secondFactorRequired`: `true` when the caller holds a staff role that grants nothing yet because no authenticator app is armed.
  - `tenantId` (optional): the tenant the `tenant` rules are about. It is absent for a caller with no tenant membership, such as a pure platform operator.
- **`PackedRules`**: an array of packed rules, `[action, subject, conditions | 0, inverted 1 | 0, fields, reason]`, with trailing absent members omitted. Each item's `items` is a `oneOf` of string, integer enum `[0, 1]`, or object, because OpenAPI cannot express tuples.

## Relationships
- `src/modules/access/openapi.root.yaml`: a graph neighbor. This file shows no reference to it, so the link is only structural.
- `shared/cases/permission-model-version.cases.yaml`: a graph neighbor. It likely relates to the `version` field, but this file does not reference it.

## Notes
- The client's copy of the abilities has no authority. It decides what to render, and every request is re-evaluated server-side. The same applies to `grantableRoles`.
- `tenant` and `platform` are always both answered. Publishing only the caller's tenant rules would force platform screens to be gated on a guessed tenant key.
- `platform` is empty for everyone except a platform operator. `tenant` is empty when there is no tenant membership.
- While `secondFactorRequired` is `true`, the rules returned are the account's customer rules. The client should show an enrolment prompt rather than a staff menu.
- The descriptions cite `shared/authorization-keys.generated.yaml` (tenant and platform rules never satisfy each other's keys) and `shared/rules/authorization-roles.generated.yaml` (the order of `grantableRoles`) as the sources of those rules.
