---
source: src/kernel/middlewares/authorizations.ts
source_sha256: 6f96cb05d99e84d805578707282e7914393b59cbdfe2784476f5c152e6ec8140
context_sha256: e2d6dfbcddd2bdd43374f92d9d8e147e0370bc7479e3ff7aa8a79c7d14421bc4
generated_at: 2026-12-24T23:32:53.733340+00:00
model: claude-code:claude-sonnet-5-5
---

# src/kernel/middlewares/authorizations.ts

## Purpose
Express guards built on the credential resolver in `@kernel/authentication`. They populate `request.authContext`, reject unauthenticated or unauthorized callers, and gate sensitive actions on how recently the caller re-authenticated. Every rejection from the identity guards is audited or logged before the response is sent, so a denied request leaves a trail. Guards take an action and a subject, never a role name. Rules are code declared beside the routes, and `assertDeclared` turns an undeclared rule into a boot failure.

## Key elements
- **`getAuth`** – populates `request.authContext` when a token is present. In `cookie` session mode it also accepts the session cookie.
- **`isAuth`** – rejects when no credential is present.
- **`requirePermission`** – rejects when the caller's role doesn't hold a given rule (action on subject). A rule's `deniedCode` can override the default `FORBIDDEN` code.
- **`requirePermissionViaCookie`** – SSE-only variant that authenticates by session cookie instead of an `Authorization` header.
- **`requireFreshAuth` / `requireFreshAuthWhen`** – gate an already-authenticated caller on how recently they proved their identity (uses `reauthWindowSeconds`, `StepUpTier`).
- **`getTokenBearer(request)`** – exported helper that extracts the bearer token from the `Authorization` header (via `bearerOf`).
- **`errorLocaleKeyFor(code)`** – maps an error code to its locale key (`FORBIDDEN` → `generic.error-forbidden`).
- **`refusalFields` / `auditRefusal` / `logRefusal`** – add route and method to refusal audit fields. `auditRefusal` stores a row and a log line. `logRefusal` logs only, for routine refusals.
- **`securityActionFor` / `noteMiss`** – classify a resolver miss and record it. A bad signature, a malformed value, or a revoked `sk_` API key raises a security event. Anything else (stale session, idle, suspended key, revoked personal token) increments `staleCredentialsTotal` and logs a line without storing a row. `noteMiss` sets `request.refusalLogged` so the following 401 doesn't log again.
- **`applySession`** – copies the resolved user into `request.authContext` and sets `sessionVia`, `credentialKind = 'session'`, and `request.caller` (via `callerInScope(..., 'tenant')`).
- **`resolveOptionsOf`** – reads the `Session-Passive: true` header so polls and keep-alives aren't counted as the person acting.
- **`continueWithSession`** – runs a resolver promise, notes misses, flags `request.sessionIdle` on an `idle` miss, applies the session, and forwards errors to `next`.
- **`takesNoSignIn`** – checks the generated `OPERATION_ROUTES` table to see whether the contract marks the operation `security: []`.
- A 401 helper for bearers that name no live session (begins at the end of the visible portion; it follows RFC 6750 §3.1, answers `SESSION_IDLE` for idle staff sessions, and skips operations that take no sign-in).

## Relationships
- **`@kernel/authentication`**: supplies the resolvers (`resolveBearer`, `resolveCookie`, `resolveCredential`, `watchCookie`, `clearDeadSessionCookie`) and the `Resolution` / `ResolveMissReason` types.
- **`@kernel/cookies`**: `bearerOf` and `readSessionCookie` read the credential.
- **`@kernel/ability`, `@kernel/permissions`**: `holds` and the permission helpers (`assertDeclared`, `callerInScope`, `callerForSubject`, `ruleId`, `staffRoleWithheld`) decide and scope authorization.
- **`@kernel/config`**: `reauthWindowSeconds` sets the re-auth freshness window.
- **`src/infrastructure/observability/audit.ts`**: `recordAudit`, `recordAuditLine`, `buildAuditEvent`, and `coreAuditActions` write the trail.
- **`src/infrastructure/observability/security-events.ts`**: `recordSecurityEvent` and the `staleCredentialsTotal` counter.
- **`src/infrastructure/http/response.ts`**: `rejectResponse` builds error responses.
- **`src/infrastructure/http/request.ts`**: `callerContextOf` builds the audit caller context.
- **`src/infrastructure/http/middlewares/rate-limit.ts`** (`apiKeyLimiter`) and **`src/infrastructure/http/middlewares/origin.ts`** (`requireAllowedOrigin`) are imported for use elsewhere in the file. This part of the file doesn't show how they're used.
- **`src/infrastructure/i18n/index.ts`** (`t`) localizes error messages.
- **`src/infrastructure/adapters/logger.ts`** provides `logger`.
- **`src/modules/admin-key/routes.ts`**: a graph neighbor. The visible portion doesn't show the interaction.

## Notes
- Credential values are never logged. A resolver miss's `credentialId` goes into the audit context only, never onto `request`, because that would key a limiter on it.
- Stale credentials are logged without a stored row on purpose. Anyone can send them at any rate, so a row each would be a write the caller chooses.
- `Session-Passive` can only make a session look more idle, so it can't be forged to gain anything.
- The `errors[].code` locale key follows one rule everywhere, so a new `deniedCode` override only needs the matching key in `locales/*.json`.
- Docs: `docs/understand/security.md` and `docs/understand/authorization.md`.
