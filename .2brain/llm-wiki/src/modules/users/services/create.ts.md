---
source: src/modules/users/services/create.ts
source_sha256: 6850d3a23d98d03f7416f9933413a12b8c9066761bb074118f42566852447205
context_sha256: e770230795ed81614664c3acaf05b7ebe9a6012015b5b86602f431777d4083ee
generated_at: 2026-12-29T06:36:13.456757+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/services/create.ts

## Purpose
Admin-side user creation. It creates a user document without an email confirmation step, because the operator who types the address counts as vouching for it. The new account gets a random password that nobody is told. It optionally grants a role in the same transaction, writes an audit trail, and asks the owner to choose their own password by email. The self-service path is `accountService.signup`, not this file.

## Key elements
- `create(data, context)` is the only export. It takes `WithServerImage<CreateUserRequest>` and a `CallerContext`. It returns `Promise<ResponseSuccess<UserDocument> | ResponseReject>`, and on success the response carries status 201.
  - **Password:** `randomBytes(32).toString('hex')`. It is never surfaced. The owner sets a real one through the link mailed after `USER_SETUP_REQUESTED`.
  - **Role pre-check:** if `role` is given, `accessService.grantRefusalAudited('tenant', role, caller.permissions, context)` runs before any write. A refusal returns `roleRefusalReject(refusal)` and nothing is created.
  - **Transaction:** `announceInTransaction` wraps these steps and the outbox event:
    1. `refuseTakenEmail(normalizeEmail(data.email), session)`.
    2. `userRepository.create({ verifiedAt: new Date(), ...data, imageUrl: data.imageUrl ?? undefined, password }, session)`.
    3. If `role` is given, `accessService.assignRole(userId, DEPLOYMENT_TENANT_ID, 'tenant', role, permissions, context, session)`.
    4. The outbox event `USER_SETUP_REQUESTED`, with `userId` as payload and aggregate id.
  - **After commit:**
    - It calls `accessService.auditRoleAssigned` if a role was granted.
    - It calls `recordAudit` with `ADMIN_USER_CREATED`.
    - It calls `emitAnalyticsEvent` with `USER_CREATED` and `{ admin_created: true }`.
    - It calls `enqueueIfPending(user)`.
    - It returns `generateSuccess(user, 201)`.

## Relationships
- `@kernel/outbox` provides `announceInTransaction`, which commits the account, the membership and the setup event atomically.
- `../repository` (`userRepository.create`) and `../model` (`UserDocument` type) handle persistence.
- `./lookups` provides `refuseTakenEmail`. `@infrastructure/persistence/normalize-email` provides `normalizeEmail`.
- `@modules/access` (`accessService`) checks and audits role grants, assigns the role and audits the assignment. `@kernel/access/tenant` provides `DEPLOYMENT_TENANT_ID`.
- `./role-refusal` provides `roleRefusalReject`, which turns a refusal into a reject response.
- `../events` provides `USER_SETUP_REQUESTED`. `../audit` provides `usersAuditActions`. `../analytics` provides `usersAnalyticsEvents`.
- `@infrastructure/observability/audit` provides `recordAudit`. `@infrastructure/observability/analytics` provides `emitAnalyticsEvent` and `buildAnalyticsBase`.
- `@infrastructure/http/response` provides `generateSuccess` and the `ResponseSuccess` and `ResponseReject` types.
- `./image` provides `enqueueIfPending`, which handles the server-supplied image after creation.
- `./index` is not imported here. It sits in the graph as a neighbor, and the file does not show how it uses `create`.

## Notes
- The role check and its refusal audit run before the transaction, so an escalation attempt leaves an audit row but no user.
- The role-assigned audit is written only after the commit.
- `verifiedAt` is set to now, and `...data` is spread after it, so a `verifiedAt` in the request would override it. Whether the request type allows one isn't visible here.
- A user created without a `role` is a plain customer. No grant is needed, because `customer` follows from `verifiedAt` being set.
- The membership is the only grant. No role column is stored on the user.
- The analytics event deliberately has no target id. It belongs to the admin and is gated by the admin's consent, and a pseudonymous id of the new user would be personal data.
- `refuseTakenEmail` only covers current addresses, since a duplicate key covers those. An address reserved for an undo has no such key.
- A failure in the transaction leaves nothing to undo, so there is no compensating delete.
