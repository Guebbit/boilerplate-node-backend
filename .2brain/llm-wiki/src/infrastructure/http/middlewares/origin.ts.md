---
source: src/infrastructure/http/middlewares/origin.ts
source_sha256: 28d800fee72b98858bf0d5164eb5c024b7d70812053b24dec0952d2233192411
context_sha256: 3bfa1cd2cfac75b129691fa678ea3da06b1e10cd8db51299d2cc67cc1d72fc51
generated_at: 2026-12-14T10:42:54.144296+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/http/middlewares/origin.ts

## Purpose
An Express middleware that guards endpoints authenticated by a cookie alone (refresh, logout, the SSE stream) against cross-site request forgery. It rejects any request whose `Origin` header names an origin outside the frontend allowlist. CORS only stops a foreign page from reading the response. This check stops the request from taking effect at all.

## Key elements
- `requireAllowedOrigin(request, response, next)`: the only export.
  - If `Origin` is absent or `isAllowedOrigin(origin)` returns true, it calls `next()`.
  - Otherwise it records an audit event and responds 403 with `t('generic.error-forbidden')` through `rejectResponse`.
- Audit entry for a rejection:
  - Action is `coreAuditActions.SECURITY_FORBIDDEN`, actor `'anonymous'`, outcome `'failure'`.
  - Metadata is `reason: 'foreign_origin'`, the origin, the request path and the method.
  - The origin is truncated to 200 characters because the attacker controls the header.

## Relationships
- `../origins` (`src/infrastructure/http/origins.ts`): supplies `isAllowedOrigin`, the allowlist check.
- `src/infrastructure/http/response.ts`: `rejectResponse` builds the 403 response.
- `src/infrastructure/http/request.ts`: `callerContextOf(request)` builds the context passed to the audit call.
- `src/infrastructure/i18n/index.ts`: `t` localizes the error message.
- `src/infrastructure/observability/audit.ts`: `recordAudit` and `coreAuditActions` write the security audit trail.
- `tests/unit/infrastructure/http/middlewares/origin.test.ts`: unit tests for this middleware.
- The other neighbors (`src/modules/account/routes.ts`, `src/modules/observability/routes.ts`, `src/kernel/middlewares/authorizations.ts`, `src/infrastructure/i18n/context.ts`) are not imported here. The route files probably attach the middleware to the endpoints named in the module doc, but that wiring is not visible in this file.

## Notes
- A request with no `Origin` passes, matching the CORS middleware's behavior. Non-browser clients (curl, health checks) and same-origin navigations are therefore not blocked. This is a CSRF defense against browsers, not an authentication mechanism.
- The audit write is attributed to `'anonymous'` even though the request may carry a valid cookie.
