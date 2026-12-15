---
source: src/modules/users/services/create.ts
source_sha256: 503fb2eb8dd84135c79e281d9bece481a6ac474ca328a8ffa68ab5f1b87e6717
context_sha256: 67bf1d7abee44e26a5c0e2b10ccba4488527f79ba500efed560d594e91688c05
generated_at: 2026-12-14T12:22:07.031109+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/services/create.ts

## Purpose
Admin-side user creation. It creates a user with no email-confirmation step, optionally grants a tenant role, and records audit and analytics. The account starts with a random password that nobody is told. The owner is emailed a link to set their own password. The self-service signup path is `accountService.signup`, not this file.

## Key elements
- **`create(data, context)`** is the only export. It takes `WithServerImage<CreateUserRequest>` and a `CallerContext`. It returns `Promise<ResponseSuccess<UserDocument> | ResponseReject>`.
  - **Password:** it generates `randomBytes(32)` as hex, and the caller never supplies one.
  - **Role pre-check:** if `role` is given, it calls `accessService.grantRefusalAudited('tenant', role, caller permissions, context)` before any write. A refusal returns `roleRefusalReject(refusal)` and no user is created.
  - **Transaction:** `announceInTransaction` creates the user with `verifiedAt: new Date()`, the request data, `imageUrl: data.imageUrl ?? undefined` and the generated password. If a role was given, it then calls `accessService.assignRole(userId, DEPLOYMENT_TENANT_ID, 'tenant', role, ..., session)`. It also publishes a `USER_SETUP_REQUESTED` outbox event with `{ userId }` in the same transaction.
  - **After commit:**
    - If a role was given, it calls `accessService.auditRoleAssigned`.
    - It calls `recordAudit` with `ADMIN_USER_CREATED` and outcome `success`.
    - It emits the `USER_CREATED` analytics event with `admin_created: true` and no target id.
    - It calls `enqueueIfPending(user)`.
  - **Result:** `generateSuccess(user, 201)`.

## Relationships
- **`@modules/access` (`accessService`)** handles role-grant checks, role assignment inside the session, and the post-commit audit of the grant.
- **`../repository`** is imported for `userRepository`, which creates the user document inside the transaction session. **`../model`** supplies the `UserDocument` type.
- **`@kernel/outbox`** supplies `announceInTransaction`, which commits the account, the role grant and the setup event together.
- **`@kernel/access/tenant`** supplies `DEPLOYMENT_TENANT_ID`, the tenant the role is granted in.
- **`../events`** supplies `USER_SETUP_REQUESTED`. **`../audit`** supplies `usersAuditActions`. **`../analytics`** supplies `usersAnalyticsEvents`.
- **`@infrastructure/observability/audit`** supplies `recordAudit`. **`@infrastructure/observability/analytics`** supplies `emitAnalyticsEvent` and `buildAnalyticsBase`.
- **`@infrastructure/http/response`** supplies `generateSuccess` and the `ResponseSuccess` and `ResponseReject` types.
- **`./image`** supplies `enqueueIfPending`, which runs on the created user after commit. **`./role-refusal`** supplies `roleRefusalReject`, which turns a refusal into a reject response.
- **`./index`** is the services barrel, listed as a graph neighbor. This file doesn't import it.

## Notes
- **No role means a plain customer.** No staff role is granted. The account counts as `customer` because `verifiedAt` is set.
- **Order matters.** The role is checked and any refusal is audited before anything is written. A rejected escalation leaves an audit row and no user. The grant audit runs only after the transaction commits.
- **No compensating delete.** The user, the membership and the setup event share one transaction, so a failure leaves nothing to undo.
- **The role membership is the only grant.** There is no role column on the user.
- **Failures are not mapped here.** The role refusal is the only path that returns a reject. Other errors propagate as rejected promises.
- **Analytics carry no target id.** The event belongs to the admin and is gated by the admin's consent. A pseudonymous id would be personal data.
- **The caller can override `verifiedAt`.** `...data` is spread after `verifiedAt: new Date()`. The `password` and `imageUrl` fields are set after the spread, so they win.
- **Further documentation:** `docs/modules/users.md#creating-with-a-role`.
