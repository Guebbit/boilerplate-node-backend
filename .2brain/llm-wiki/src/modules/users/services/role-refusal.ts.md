---
source: src/modules/users/services/role-refusal.ts
source_sha256: 26ca73f666a8131bcb7e13435b0b6a97b7fc8d08d16fe086e790ed66fe589730
context_sha256: bc5fb09cdb3e74aa8e0d60b576805805f6644211f306bec78e6af4b38e6bed5d
generated_at: 2026-12-25T00:36:44.546476+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/services/role-refusal.ts

## Purpose
Translates a refused role grant into an HTTP rejection. A caller who isn't allowed to hand out roles gets a 403, and a role name that can't be assigned gets a 422 on the `role` field. It is shared by the admin create flow and the role endpoint, so both return the same answers.

## Key elements
- `roleRefusalReject(refusal: GrantRefusal): ResponseReject`: the file's only export.
  - If `refusal.kind === 'not_granter'`, it returns `roleManagementRequired()`, a 403 `ROLE_MANAGEMENT_REQUIRED` for a granter without `assign:Role`.
  - Otherwise it returns `generateReject(422, [fieldError('role', t('users.role-not-assignable'))])`, a translated 422 naming the `role` field.
  - The internal refusal sentence is never echoed to the client.

## Relationships
- `src/modules/access/index.ts` supplies `roleManagementRequired` and the `GrantRefusal` type. The grant and protection logic (`src/modules/access/services/grants.ts`, `src/modules/access/services/protection.ts`) sits behind that module. This file doesn't import them directly.
- `src/infrastructure/http/response.ts` supplies `generateReject`, `fieldError` and the `ResponseReject` type used to build the rejection.
- `src/infrastructure/i18n/index.ts` supplies `t`, which translates the `users.role-not-assignable` message. `src/infrastructure/i18n/context.ts` is a neighbor in the graph, but this file doesn't use it directly.
- `src/modules/users/services/create.ts` (admin create) and `src/modules/users/services/role.ts` (role door) are the consumers named in the module doc.

## Notes
- Only the `not_granter` refusal kind maps to 403. Every other kind becomes the same generic 422 on `role`.
