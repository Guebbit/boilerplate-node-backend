---
source: src/infrastructure/http/middlewares/origin.ts
source_sha256: 28d800fee72b98858bf0d5164eb5c024b7d70812053b24dec0952d2233192411
context_sha256: 9093c5b255fb25646c956dadd83b28d1b7cd2bf623763bce830cd6b955ce4efb
generated_at: 2026-12-14T07:52:13.875230+00:00
model: claude-code:claude-sonnet-5-5
---

# src/infrastructure/http/middlewares/origin.ts

## Purpose
An Express middleware that guards endpoints authenticated only by a cookie (refresh, logout, and the SSE stream) against CSRF. If a request carries an `Origin` header naming an origin that isn't on the allowlist, it is refused with 403 and an audit record is written. CORS only stops a foreign page from reading the response. This middleware stops the request from acting at all.

## Key elements
- `requireAllowedOrigin(request, response, next)`: the only export.
  - Reads the `Origin` header.
  - If the header is absent or `isAllowedOrigin(origin)` is true, it calls `next()`.
  - Otherwise it calls `recordAudit` with `SECURITY_FORBIDDEN` and replies 403 via `rejectResponse` with the localized `generic.error-forbidden` message.

## Relationships
- `../origins` (`src/infrastructure/http/origins.ts`): supplies `isAllowedOrigin`, the allowlist check.
- `src/infrastructure/http/response.ts`: `rejectResponse` builds the 403 reply.
- `src/infrastructure/http/request.ts`: `callerContextOf(request)` builds the context passed to the audit call.
- `src/infrastructure/i18n/index.ts`: `t()` translates the error message.
- `src/infrastructure/observability/audit.ts`: provides `recordAudit` and `coreAuditActions`, used to log the rejection.
- `tests/unit/infrastructure/http/middlewares/origin.test.ts`: unit tests for this middleware.

## Notes
- A request with no `Origin` passes, since it isn't a browser cross-origin call (curl, health checks, same-origin navigation). This matches how the CORS middleware treats such requests.
- The audit entry uses `actorUserId: 'anonymous'`, `outcome: 'failure'`, and `reason: 'foreign_origin'`. Its metadata also records the route and method.
- The logged `origin` is truncated to 200 characters because the header value is attacker-controlled.
