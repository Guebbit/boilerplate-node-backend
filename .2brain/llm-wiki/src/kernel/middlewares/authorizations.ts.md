---
source: src/kernel/middlewares/authorizations.ts
source_sha256: 3d8259a45ce6ab130792b259cb2e104a17bbc0ae5ceb59e91bf09de29805c421
context_sha256: 99e161255afba4075dd481aa7cf46fc94dc09a53cd0626e84bfad577c8095b67
generated_at: 2026-12-14T11:03:58.999479+00:00
model: claude-code:claude-sonnet-5-5
---

# src/kernel/middlewares/authorizations.ts

## Purpose
Express guards built on the credential resolver in `src/kernel/authentication.ts`. They populate `request.authContext`, reject unauthenticated callers, enforce permission rules, and gate callers on how recently they authenticated. Every rejection from the identity guards is audited before the response is sent, so a denied request always leaves a trail. Guards take an action and a subject, never a role name. `assertDeclared` refuses a rule that no module owns, so a typo at a mount fails at boot.

## Key elements
- `getAuth`: populates `request.authContext` when a token is present. In `cookie` session mode it also accepts the session cookie.
- `isAuth`: rejects when no credential is present.
- `requirePermission`: rejects when the caller's role does not hold the given rule.
- `requirePermissionViaCookie`: SSE-only variant that authenticates by session cookie instead of an `Authorization` header.
- `requireFreshAuth` / `requireFreshAuthWhen`: gate an already-authenticated caller on how recently they proved their identity.
- `getTokenBearer(request)`: exported helper that extracts the bearer token from the `Authorization` header via `bearerOf`.
- `errorLocaleKeyFor(code)`: maps an error code to a locale key, e.g. `EMAIL_NOT_VERIFIED` becomes `generic.error-email-not-verified`. It is used for `requirePermission`'s default and for a rule's `deniedCode` override.
- `refusalFields`, `auditRefusal`, `logRefusal`: build refusal audit fields (adding route and method, outcome `failure`).
  - `auditRefusal` calls `recordAudit`, which writes a log line and a stored row.
  - `logRefusal` calls `recordAuditLine`, which writes a log line only.
- `securityActionFor(kind, reason)`: returns a security audit action only for attack-like misses. These are `invalid_signature`, `malformed`, and a revoked `api_key`. Otherwise it returns `undefined`.
- `noteMiss`: handles a credential the resolver refused.
  - Sets `request.refusalLogged` so the following 401 does not log again.
  - An attack-like miss goes to `recordSecurityEvent`.
  - A stale credential increments `staleCredentialsTotal` and gets a log line only.
  - Attaches `credentialId` to the audit context, never to `request`.
- `applySession`: copies the resolved user's fields onto `request.authContext`, sets `request.sessionVia` (`bearer` or `cookie`), and sets `request.caller` via `callerInScope(..., 'tenant')`.
- `resolveOptionsOf`: reads the `Session-Passive: true` header so polls and keep-alives are not counted as activity.
- `continueWithSession`: resolves a session credential and applies it. A miss is noted, `request.sessionIdle` is set on an `idle` miss, and `onMiss` and `refuseDead` hooks run. Resolution errors go to `next`.
- `takesNoSignIn`: checks the generated `OPERATION_ROUTES` table to see whether the contract marks the operation as open (`security: []`). HEAD is treated as GET.
- The 401 for a bearer that names no live session is documented as RFC 6750 §3.1 behavior. It is not refused for operations that take no sign-in, and an idle staff session answers `SESSION_IDLE`. The visible content ends partway through this part.

## Relationships
- `src/kernel/authentication.ts`: supplies `resolveBearer`, `resolveCookie`, `watchCookie`, `clearDeadSessionCookie`, `resolveCredential`, `cookieAuthenticatesRequests`, `API_KEY_TOKEN_PREFIX`, and the `Resolution` types.
- `src/kernel/permissions.ts`: provides `assertDeclared`, `callerInScope`, `callerForSubject`, `ruleId`, `staffRoleWithheld`, and the `ActionOn`, `PermissionSubject` and `StepUpTier` types.
- `src/kernel/ability.ts`: `holds`.
- `src/kernel/cookies.ts`: `bearerOf` and `readSessionCookie`.
- `src/kernel/config.ts`: `reauthWindowSeconds`.
- `src/infrastructure/observability/audit.ts`: `recordAudit`, `recordAuditLine`, `coreAuditActions` and `buildAuditEvent`.
- `src/infrastructure/observability/security-events.ts`: `recordSecurityEvent`, `staleCredentialsTotal` and the `SecurityEventAction` type.
- `src/infrastructure/http/response.ts`: `rejectResponse` builds the rejection responses.
- `src/infrastructure/http/request.ts`: `callerContextOf` builds the audit caller context.
- `src/infrastructure/http/middlewares/rate-limit.ts`: `apiKeyLimiter`.
- `src/infrastructure/http/middlewares/origin.ts`: `requireAllowedOrigin`.
- `src/infrastructure/i18n/index.ts`: `t` translates error messages.
- `src/infrastructure/adapters/logger.ts`: `logger`.
- `@api/error-codes` and `@api/operation-routes`: error codes and the route table.
- `src/modules/account/routes.ts`: listed as a graph neighbor. The visible content does not show how the two interact.

## Notes
- The `Session-Passive` header can only make a session look more idle, so it cannot be forged to gain anything.
- Routine refusals (no credential, stale credential) are logged but not stored, since callers can send them at any rate. Only attack-like misses and explicit refusals produce stored rows.
- A suspended `sk_` key is treated as stale, not as an attack.
- Credential IDs are kept out of `request` so that no rate limiter can key on them.
