---
source: src/modules/users/services/role-refusal.ts
generated_at: 2026-12-14T12:24:45.920719+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/services/role-refusal.ts

## Purpose
Turns a refused role grant into the HTTP answer. A granter who may not hand out roles gets a 403. A role name that cannot be given gets a 422 on the `role` field. The admin create flow and the role door (`src/modules/users/services/role.ts`) share it, so both return the same rejection.

## Key elements
- `roleRefusalReject(refusal: GrantRefusal): ResponseReject` is the only export. It takes the refusal that `accessService.grantRefusalAudited` produced.
  - If `refusal.kind === 'not_granter'`, it returns `roleManagementRequired()`, a 403 `ROLE_MANAGEMENT_REQUIRED` for a granter without `assign:Role`.
  - For any other kind, it returns `generateReject(422, [fieldError('role', t('users.role-not-assignable'))])`. This is a translated 422 that names the `role` field.

## Relationships
- `src/modules/access/index.ts` (`@modules/access`) supplies `roleManagementRequired` and the `GrantRefusal` type.
- `src/infrastructure/http/response.ts` supplies `generateReject`, `fieldError` and the `ResponseReject` type used to build the reply.
- `src/infrastructure/i18n/index.ts` (`@infrastructure/i18n`) supplies `t`, which translates the `users.role-not-assignable` message.
- `src/modules/users/services/create.ts` (admin create) and `src/modules/users/services/role.ts` (role door) are the shared callers named in the module doc.

## Notes
- The refusal's internal sentence is never echoed to the client. The 422 always uses the translated `users.role-not-assignable` message.
- Only `not_granter` maps to 403. Every other refusal kind maps to the 422.
