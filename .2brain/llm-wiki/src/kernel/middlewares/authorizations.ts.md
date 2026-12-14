---
source: src/kernel/middlewares/authorizations.ts
source_sha256: 3d8259a45ce6ab130792b259cb2e104a17bbc0ae5ceb59e91bf09de29805c421
context_sha256: e2d6dfbcddd2bdd43374f92d9d8e147e0370bc7479e3ff7aa8a79c7d14421bc4
generated_at: 2026-12-14T08:08:33.410869+00:00
model: claude-code:claude-sonnet-5-5
---

# src/kernel/middlewares/authorizations.ts

## Purpose
Express guards built on the resolver in `src/kernel/authentication.ts`. They populate `request.authContext`, reject unauthenticated or unauthorized callers, and gate sensitive actions on how recently the caller proved their identity. Guards take an action and a subject, never a role name. Rules are declared in code beside the routes that check them, and `assertDeclared` refuses a rule no module owns, so a typo in a mount fails at boot. Every rejection from the identity guards is audited before the response is sent.

## Key elements
The visible part of the file defines the following. The module doc lists more guards than the visible code shows.

- **`getAuth`** (per module doc): populates `request.authContext` when a token is present. In `cookie` session mode it also accepts the session cookie.
- **`isAuth`** (per module doc): rejects when no token is present.
- **`requirePermission`** (per module doc): rejects when the caller's role does not hold a given rule.
- **`requirePermissionViaCookie`** (per module doc): SSE-only variant that authenticates by session cookie instead of an `Authorization` header.
- **`requireFreshAuth` / `requireFreshAuthWhen`** (per module doc): gate an already-authenticated caller on how recently they authenticated.
- **`getTokenBearer(request)`** (exported): extracts the bearer token from the `Authorization` header via `bearerOf`. It returns `undefined` if the header is absent or not `Bearer`.
- **`errorLocaleKeyFor(code)`**: maps an error code to a locale key, e.g. `EMAIL_NOT_VERIFIED` becomes `generic.error-email-not-verified`. It applies to the default `FORBIDDEN` and to a rule's `deniedCode` override.
- **`refusalFields` / `auditRefusal` / `logRefusal`**: build failure-outcome audit fields with the route and method added. `auditRefusal` stores a row and a log line through `recordAudit`. `logRefusal` writes only a log line through `recordAuditLine`, for routine refusals such as a missing or stale credential, so callers can't force a database write per request.
- **`securityActionFor(kind, reason)`**: maps a resolver miss to a security audit action. These are `invalid_signature`, `malformed`, and a revoked `api_key`. Any other miss returns `undefined`, meaning a stale credential.
- **`noteMiss`**: handles a refused credential.
  - It sets `request.refusalLogged` so the later 401 does not log it again.
  - It attaches the key's `credentialId` to the audit context only, never to `request`.
  - For a stale credential it increments `staleCredentialsTotal` and logs a `SECURITY_UNAUTHORIZED` line.
  - For a named attack it calls `recordSecurityEvent`.
- **`applySession`**: copies a fixed set of fields from the resolved user onto `request.authContext`. It sets `request.sessionVia` (`bearer` or `cookie`) and `request.caller` via `callerInScope(..., 'tenant')`.
- **`resolveOptionsOf`**: reads the `Session-Passive: true` header so polls and keep-alives are not counted as activity. The header can only make a session look more idle.
- **`continueWithSession`**: awaits a resolution. On a miss it records it, sets `request.sessionIdle` for an `idle` miss, and runs `onMiss`. On success it applies the session. A credential that names nobody can be refused via `refuseDead`. Errors go to `next`.
- **`takesNoSignIn`**: checks `OPERATION_ROUTES` to see whether the matched operation is declared `security: []` for the request's method. `HEAD` is treated as `GET`.
- A bearer-refusal helper, whose doc mentions `refuseInvalidApiKey`, is cut off in the visible content.

## Relationships
- **`src/kernel/authentication.ts`**: supplies `resolveBearer`, `resolveCookie`, `watchCookie`, `clearDeadSessionCookie`, `resolveCredential`, `cookieAuthenticatesRequests`, `API_KEY_TOKEN_PREFIX` and the `Resolution` and `ResolveMissReason` types.
- **`src/kernel/permissions.ts`**: supplies `assertDeclared`, `callerForSubject`, `callerInScope`, `ruleId`, `staffRoleWithheld` and the `ActionOn`, `PermissionSubject` and `StepUpTier` types.
- **`src/kernel/ability.ts`**: supplies `holds`.
- **`src/kernel/cookies.ts`**: supplies `bearerOf` and `readSessionCookie`.
- **`src/kernel/config.ts`**: supplies `reauthWindowSeconds`, used for the fresh-auth gates.
- **`src/infrastructure/observability/audit.ts`**: supplies `recordAudit`, `recordAuditLine`, `coreAuditActions` and `buildAuditEvent`.
- **`src/infrastructure/observability/security-events.ts`**: supplies `recordSecurityEvent`, `staleCredentialsTotal` and `SecurityEventAction`.
- **`src/infrastructure/http/request.ts`**: supplies `callerContextOf`.
- **`src/infrastructure/http/response.ts`**: supplies `rejectResponse` and `ResponseErrorItem`.
- **`src/infrastructure/http/middlewares/rate-limit.ts`**: supplies `apiKeyLimiter`.
- **`src/infrastructure/http/middlewares/origin.ts`**: supplies `requireAllowedOrigin`.
- **`src/infrastructure/i18n/index.ts`**: supplies `t`, for localized rejection messages.
- **`src/infrastructure/adapters/logger.ts`**: supplies `logger`.
- **`@api/error-codes` and `@api/operation-routes`**: supply `ERROR_CODES` and `OPERATION_ROUTES`.
- **`src/modules/admin-key/routes.ts`**: a graph neighbor. The visible portion shows no direct interaction with it.

## Notes
- A refusal is audited or logged before the response is sent. Only attacks (bad signature, malformed token, revoked `sk_` key) get a stored audit row. Expired or revoked session JWTs, idle sessions and `suspended` keys are only counted and logged.
- `request.refusalLogged` prevents double-logging between `noteMiss` and the 401 response.
- A credential's `credentialId` is deliberately kept off `request` so a rate limiter cannot key on it.
- Locale keys for error codes follow `generic.error-<code-kebab-case>`. A new `deniedCode` only needs a matching key in `locales/*.json`.
- See `docs/understand/security.md` and `docs/understand/authorization.md` for background.
