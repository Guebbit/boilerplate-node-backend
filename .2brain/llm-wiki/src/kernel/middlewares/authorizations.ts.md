---
source: src/kernel/middlewares/authorizations.ts
source_sha256: 09da38d26525158aa696641be2749ef7aec76f745722dfd25e6028a56a11e1b3
context_sha256: e2d6dfbcddd2bdd43374f92d9d8e147e0370bc7479e3ff7aa8a79c7d14421bc4
generated_at: 2026-12-29T05:24:47.785980+00:00
model: claude-code:claude-sonnet-5-5
---

# src/kernel/middlewares/authorizations.ts

## Purpose
Express guards built on the credential resolver in `@kernel/authentication`. They populate `request.authContext`, reject unauthenticated callers, enforce permission rules, and gate callers on how recently they authenticated. Every identity-guard refusal leaves a trail. A log line is always written, and a stored audit row is written when the refusal names an attack or refuses a known caller. Guards take an action and a subject, never a role name. Role contents come from shared YAML, and `assertDeclared` refuses a rule that no module owns, so a typo in a mount fails at boot.

## Key elements
- `getAuth` populates `request.authContext` when a token is present. In `cookie` session mode it also accepts the session cookie.
- `isAuth` rejects when the token is missing.
- `requirePermission` rejects when the caller's role does not hold the given rule.
- `requirePermissionViaCookie` is the SSE-only variant. It authenticates by session cookie instead of an `Authorization` header.
- `requireFreshAuth` and `requireFreshAuthWhen` gate an authenticated caller on how recently they proved their identity.
- `getTokenBearer(request)` is exported. It extracts the bearer token from the `Authorization` header with `bearerOf`, and returns `undefined` if the header is absent or not a `Bearer` scheme.
- `errorLocaleKeyFor` maps an error code to a locale key, e.g. `FORBIDDEN` → `generic.error-forbidden`. It serves both the default and a rule's `deniedCode` override.
- `refusalFields`, `auditRefusal` and `logRefusal` are internal helpers.
  - `refusalFields` adds the route and method to each refusal record.
  - `auditRefusal` writes a log line plus a stored row via `recordAudit`.
  - `logRefusal` writes a log line only, via `recordAuditLine`, for routine refusals.
- `securityActionFor` classifies a credential miss as an attack. `invalid_signature` and `malformed` always count, and `revoked` counts only for an `api_key`. Everything else, such as expired sessions, suspended keys and revoked personal tokens, returns `undefined`.
- `noteMiss` handles a refused credential.
  - It sets `request.refusalLogged` so the following 401 does not log again.
  - An attack goes to `recordSecurityEvent`.
  - A stale credential increments `staleCredentialsTotal` and writes a log line only.
  - `credentialId` goes into the audit context, never onto `request`.
- `applySession` copies a fixed set of user fields into `request.authContext` and sets `sessionVia`, `credentialKind = 'session'` and `request.caller` (via `callerInScope(..., 'tenant')`).
- `resolveOptionsOf` reads the `Session-Passive: true` header, which marks a poll or keep-alive so it is not counted as activity. It can only make a session look more idle.
- `continueWithSession` resolves a session credential and then calls `next`.
  - A miss goes through `noteMiss`, and an `idle` miss sets `request.sessionIdle`.
  - A verified account that may no longer act is logged as reason `nobody`.
  - Failures go to `next(error)`.
- `takesNoSignIn` reports whether the contract marks an operation as `security: []`, using the generated `OPERATION_ROUTES` table.

## Relationships
- `@kernel/authentication` supplies the resolvers (`resolveBearer`, `resolveCookie`, `resolveCredential`, `watchCookie`, `clearDeadSessionCookie`, etc.) and the `Resolution` and `ResolveMissReason` types.
- `@kernel/permissions` and `@kernel/ability` supply rule declaration and checking (`assertDeclared`, `callerForSubject`, `callerInScope`, `ruleId`, `staffRoleWithheld`, `holds`). `@kernel/cookies` reads the bearer header and the session cookie.
- `@kernel/config` supplies `reauthWindowSeconds` for the freshness checks.
- `infrastructure/observability/audit.ts` and `security-events.ts` supply audit rows and lines, security events and the `staleCredentialsTotal` counter.
- `infrastructure/http/response.ts` supplies `rejectResponse`. `infrastructure/http/request.ts` supplies `callerContextOf`.
- `infrastructure/i18n` supplies `t` for localized error messages. `infrastructure/adapters/logger.ts` supplies `logger`.
- `infrastructure/http/middlewares/rate-limit.ts` supplies `apiKeyLimiter`, and `origin.ts` supplies `requireAllowedOrigin`. Both are imported here.
- `modules/admin-key/routes.ts` is a graph neighbor. This excerpt shows no direct interaction with it.

## Notes
- Routine refusals (missing, expired, idle or suspended credentials) are logged only, not stored, because callers control their rate. Only attack-like refusals and refusals of known callers get stored rows.
- `request.refusalLogged` prevents duplicate lines when a request passes `getAuth` twice, such as a cookie that names nobody continuing as a guest.
- Refusal logs carry the route, method, kind and reason, and never the credential.
