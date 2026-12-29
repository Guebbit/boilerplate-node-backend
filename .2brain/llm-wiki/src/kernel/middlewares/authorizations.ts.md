---
source: src/kernel/middlewares/authorizations.ts
source_sha256: 09da38d26525158aa696641be2749ef7aec76f745722dfd25e6028a56a11e1b3
context_sha256: 99e161255afba4075dd481aa7cf46fc94dc09a53cd0626e84bfad577c8095b67
generated_at: 2026-12-29T06:14:00.544246+00:00
model: claude-code:claude-sonnet-5-5
---

# src/kernel/middlewares/authorizations.ts

## Purpose
Express guards built on the credential resolver in `kernel/authentication.ts`. They populate `request.authContext`, reject unauthenticated callers, check permission rules, and require a recent login. Every identity-guard refusal is logged. Refusals that name an attack, or that refuse a known caller, are also stored as audit rows. Guards take an action and a subject, never a role name. Role contents come from shared YAML data. Rules are declared in code beside the routes that use them. `assertDeclared` rejects any rule no module owns, so a typo in a mount fails at boot.

## Key elements
- `getAuth`: populates `request.authContext` when a token is present. In `cookie` session mode it also accepts the session cookie.
- `isAuth`: rejects the request when no credential is present.
- `requirePermission`: rejects when the caller's role does not hold the given rule. A rule's `deniedCode` can override the default `FORBIDDEN` code.
- `requirePermissionViaCookie`: the SSE-only variant. It authenticates by session cookie instead of an `Authorization` header.
- `requireFreshAuth` / `requireFreshAuthWhen`: require that an already-authenticated caller proved their identity recently. They use `reauthWindowSeconds` from `@kernel/config`.
- `getTokenBearer(request)`: exported helper that reads the bearer token from the `Authorization` header via `bearerOf`.
- `errorLocaleKeyFor(code)`: maps an error code to a locale key, for example `EMAIL_NOT_VERIFIED` → `generic.error-email-not-verified`.
- `refusalFields`, `auditRefusal`, `logRefusal`: build refusal audit fields with route and method added. `auditRefusal` stores a row. `logRefusal` writes a log line only.
- `securityActionFor(kind, reason)`: maps a resolver miss to a security action. `invalid_signature` and `malformed` are attacks, and so is a revoked `api_key`. Everything else returns `undefined`.
- `noteMiss`: handles a resolver miss. Stale credentials only increment `staleCredentialsTotal` and log a line. Attack-class misses go to `recordSecurityEvent`. It sets `request.refusalLogged` so the later 401 does not log a second line.
- `applySession`: sets `authContext`, `sessionVia`, `credentialKind = 'session'`, and `caller` (via `callerInScope(..., 'tenant')`).
- `resolveOptionsOf`: reads the `Session-Passive: true` header to mark a poll or keep-alive as passive. The header can only make a session look more idle.
- `continueWithSession`: resolves a session credential, applies it, and calls `next`. It sets `request.sessionIdle` on an `idle` miss.
- `takesNoSignIn`: reports whether the generated route table (`OPERATION_ROUTES`) marks an operation as `security: []` (login, refresh, signup, password reset and so on). The visible code is cut off partway through this function.

## Relationships
- **`kernel/authentication.ts`**: supplies the resolvers (`resolveBearer`, `resolveCookie`, `resolveCredential`, `watchCookie`, `clearDeadSessionCookie`), `hasSession`, `cookieAuthenticatesRequests`, `bearerCredentialKindOf` and the `Resolution` and `ResolveMissReason` types.
- **`kernel/permissions.ts`**: supplies `assertDeclared`, `callerInScope`, `callerForSubject`, `ruleId`, `staffRoleWithheld` and the `ActionOn`, `PermissionSubject` and `StepUpTier` types.
- **`kernel/ability.ts`**: supplies `holds`, which tests whether a role holds a rule.
- **`kernel/cookies.ts`**: supplies `bearerOf` and `readSessionCookie`.
- **`kernel/config.ts`**: supplies `reauthWindowSeconds`.
- **`infrastructure/http/response.ts`**: `rejectResponse` builds the error responses.
- **`infrastructure/http/request.ts`**: `callerContextOf` builds the caller context used in audit lines.
- **`infrastructure/observability/audit.ts`**: `recordAudit`, `recordAuditLine`, `coreAuditActions` and `buildAuditEvent`.
- **`infrastructure/observability/security-events.ts`**: `recordSecurityEvent` and the `staleCredentialsTotal` counter.
- **`infrastructure/http/middlewares/rate-limit.ts`**: imports `apiKeyLimiter`.
- **`infrastructure/http/middlewares/origin.ts`**: imports `requireAllowedOrigin`.
- **`infrastructure/i18n`**: `t` translates the refusal messages.
- **`infrastructure/adapters/logger.ts`**: imports `logger`.
- **`modules/account/routes.ts`**: a graph neighbor. The visible portion shows no direct interaction.

## Notes
- Routine refusals are logged only. These are a missing or stale credential, an expired or revoked session JWT, a `suspended` key, and a revoked or expired personal token. Anyone can send them at any rate, so a stored row each would let the caller choose the write volume.
- Attack-class misses (bad signature, malformed value, revoked `sk_` key) are stored as security events.
- The `credentialId` from a miss goes into the audit context only. It is deliberately not put on `request`, because that would key a limiter on it.
- A request can pass `getAuth` twice, for example a cookie naming nobody that continues as a guest. `refusalLogged` keeps that to one log line.
- The locale-key convention (`generic.error-<kebab-case-code>`) means a new `deniedCode` needs only a matching key in `locales/*.json`.
- See `docs/understand/security.md` and `docs/understand/authorization.md` for background.
