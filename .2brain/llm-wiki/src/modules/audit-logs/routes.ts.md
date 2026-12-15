---
source: src/modules/audit-logs/routes.ts
source_sha256: e757ab52855cf2fe61a83d37e30c8f3b7551ce19488c6b49869a469b6813b7b6
context_sha256: 48566309590b061d99a2c7980f2879e01d4fd7cabb8f99dd9c085b0081bd2c7b
generated_at: 2026-12-14T11:50:50.322373+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/audit-logs/routes.ts

## Purpose
Defines the `/audit` Express router for the audit-logs module. It exposes a single read-only endpoint that returns a tenant's own action history. Access is limited to roles or credentials that hold the `read:AuditLog` permission. It is not meant for the platform operator.

## Key elements
- `router`: the exported Express `Router`.
- `router.use(getAuth, isAuthOrCredential, requirePermission('read', 'AuditLog'))`: applies authentication, then the "user or credential" check, then the `read:AuditLog` permission check to every route on the router.
- `router.get('/', getAudit)`: `GET /audit`, handled by the `getAudit` controller. It is the router's only route.

## Relationships
- `src/kernel/middlewares/authorizations.ts`: supplies `getAuth`, `isAuthOrCredential` and `requirePermission`, which make up the router-wide guard.
- `src/modules/audit-logs/controllers/get-audit.ts`: supplies `getAudit`, the handler for `GET /`.
- `src/modules/audit-logs/module.ts`: a graph neighbor of this file. The code here shows no interaction with it. The exported `router` is presumably mounted there, but that is not visible in this file.

## Notes
- The source comment says the guard is applied the same way a `users` module `routes.ts` guards its whole surface.
- `isAuthOrCredential` is used so that machine callers, such as compliance or SIEM integrations, can pull the trail with a credential that holds `read:AuditLog`.
- The controller does not read `authContext`.
- Because the guard is attached with `router.use`, any route added later is protected by default.
- Further documentation is referenced at `docs/modules/audit-logs.md#the-pipeline`.
