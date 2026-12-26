---
source: src/kernel/middlewares/authorizations.ts
source_sha256: 6f96cb05d99e84d805578707282e7914393b59cbdfe2784476f5c152e6ec8140
context_sha256: 99e161255afba4075dd481aa7cf46fc94dc09a53cd0626e84bfad577c8095b67
generated_at: 2026-12-24T23:48:39.953754+00:00
model: claude-code:claude-sonnet-5-5
---

# src/kernel/middlewares/authorizations.ts

## Purpose
Express guards built on the resolver in `src/kernel/authentication.ts`. `getAuth` populates `request.authContext` when a credential is present. `isAuth` rejects when none is. `requirePermission` rejects when the caller's role lacks a rule. `requirePermissionViaCookie` is the SSE-only variant that authenticates by session cookie. `requireFreshAuth` and `requireFreshAuthWhen` gate an authenticated caller on how recently they proved their identity. Identity-guard rejections are audited before the response is sent.

Guards take an action and a subject, never a role name. Roles are editable data, and rules are code declared beside the routes. `assertDeclared` refuses a rule no module owns, so a typo in a mount fails at boot.

## Key elements
The visible portion of the file defines these items. Further guards are described in the module doc but are not shown here.

- **`getTokenBearer(request)`** (exported): returns the bearer token from the `Authorization` header via `bearerOf`. It returns `undefined` if the header is absent or not `Bearer`.
- **`errorLocaleKeyFor(code)`**: maps an error code to a locale key, so `FORBIDDEN` becomes `generic.error-forbidden`. It is used for both `requirePermission`'s default and a rule's `deniedCode` override.
- **`refusalFields` / `auditRefusal` / `logRefusal`**: build failure audit fields with `route` and `method` added to the metadata.
  - `auditRefusal` stores an audit row through `recordAudit`.
  - `logRefusal` writes only a log line through `recordAuditLine`. It is used for routine refusals such as a missing or stale credential, so a caller can't force a database write per request.
- **`securityActionFor(kind, reason)`**: returns a security action only for attack-like misses. These are `invalid_signature`, `malformed`, and a revoked `api_key`. Otherwise it returns `undefined`.
- **`noteMiss(request, kind, miss)`**: handles a credential the resolver refused.
  - It sets `request.refusalLogged` so the following 401 doesn't log it again.
  - It puts the `credentialId` into the audit context only, never on `request`, which would key a limiter on it.
  - Stale misses increment `staleCredentialsTotal` and write a log line as `SECURITY_UNAUTHORIZED`.
  - Attack-like misses go through `recordSecurityEvent`.
- **`applySession(request, user, via)`**: copies the resolved user fields onto `request.authContext`. It also sets `sessionVia`, `credentialKind = 'session'`, and `request.caller` via `callerInScope(..., 'tenant')`.
- **`resolveOptionsOf(request)`**: reads the `Session-Passive: true` header into `ResolveOptions.passive`. The header can only make a session look more idle, so it can't be forged to gain anything.
- **`continueWithSession(...)`**: awaits a resolution and records any miss. It flags `sessionIdle` on an `idle` miss and applies the session on success. If a `refuseDead` callback is supplied and returns `true`, it ends the request there. Otherwise it calls `next()`, and any error is passed to `next`.
- **`takesNoSignIn(request)`**: checks `OPERATION_ROUTES`, the generated contract route table, to see whether the matched operation declares `security: []` for the method. It treats `HEAD` as `GET` and strips a trailing slash. A request that matches no operation is not exempt.

## Relationships
- **`src/kernel/authentication.ts`**: supplies the resolvers (`resolveBearer`, `resolveCookie`, `resolveCredential`, and others), the `Resolution` and `ResolveMissReason` types, and the cookie and credential-kind helpers.
- **`src/kernel/permissions.ts` and `src/kernel/ability.ts`**: provide rule declaration and checking (`assertDeclared`, `callerForSubject`, `callerInScope`, `ruleId`, `staffRoleWithheld`, `holds`) and the `StepUpTier` and `ActionOn` types.
- **`src/kernel/cookies.ts`**: `bearerOf` and `readSessionCookie` read credentials from requests.
- **`src/kernel/config.ts`**: provides `reauthWindowSeconds` for the freshness guards.
- **`src/infrastructure/observability/audit.ts`**: provides `recordAudit`, `recordAuditLine`, `coreAuditActions`, and `buildAuditEvent`.
- **`src/infrastructure/observability/security-events.ts`**: provides `recordSecurityEvent` and the `staleCredentialsTotal` counter.
- **`src/infrastructure/http/request.ts`**: `callerContextOf` builds the caller context for audit events.
- **`src/infrastructure/http/response.ts`**: `rejectResponse` sends the error responses.
- **`src/infrastructure/http/middlewares/rate-limit.ts` and `src/infrastructure/http/middlewares/origin.ts`**: `apiKeyLimiter` and `requireAllowedOrigin` are imported here.
- **`src/infrastructure/i18n/index.ts`**: `t` localizes error messages.
- **`src/infrastructure/adapters/logger.ts`**: provides the logger.
- **`@api/operation-routes` and `@api/error-codes`**: the route table and the error codes.
- **`src/modules/account/routes.ts`**: a graph neighbor that likely mounts these guards. The visible portion doesn't show the interaction.

## Notes
- Routine refusals (no credential, expired or revoked session, suspended key, revoked or expired personal token) are counted and logged but never stored. Only forgeries and revoked `sk_` keys become audit and security events.
- A bearer that names no live session is refused with a 401 so the client can refresh and retry. This follows RFC 6750 §3.1. An idle staff session answers `SESSION_IDLE`, and operations that take no sign-in are not refused.
- In `cookie` session mode, `getAuth` also accepts the session cookie.
