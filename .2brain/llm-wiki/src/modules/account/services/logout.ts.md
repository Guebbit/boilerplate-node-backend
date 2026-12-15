---
source: src/modules/account/services/logout.ts
source_sha256: 1754dba7dec5d7c0e027e585ebe4000bbdb23015be57a8d88e20aa3acd3b7e88
context_sha256: 95a2991c9910a8957ddc9285350579a221dd602df0ff3a93dfd5156c09f65aac
generated_at: 2026-12-14T11:20:59.946613+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/services/logout.ts

## Purpose
Implements deliberate session endings for an account: revoking one of the caller's own sessions, logging out of the current session, and logging out everywhere. Each flow records an audit entry, and the logout flows also emit an analytics event.

## Key elements
- **`SessionRevocation`** – result type with `revoked` (a session matched and was removed) and `current` (the removed session is the one the caller's credential names).
- **`isOwnFamily`** (private) – hashes the credential, looks up the row with `sessionRepository.findByHash`, and checks that it belongs to the given user and session family. It compares by family, not row, so a `jwt` cookie one rotation behind still counts.
- **`sessionRevoke(userId, sessionId, credential, context)`** – checks `isOwnFamily` first, then calls `sessionRepository.removeFamily`. It writes an `AUTH_SESSION_REVOKED` audit row only if something was removed. It returns `{ revoked, current }`, where `current` is true only if a session was removed and the credential belonged to it.
- **`logoutCurrentSession(credential, context)`** – removes the family named by the hashed credential, if there is one. It always records `AUTH_LOGGED_OUT` and emits `USER_LOGGED_OUT` with `scope: 'session'`, even when no cookie was sent.
- **`logoutEverywhere(userId, context)`** – looks up the user through the account user service.
  - If the user is not found, it rejects with 401.
  - Otherwise it calls `revokeFor('logout-all', user.id)` and returns `generateSuccess(user)`.
  - Errors are mapped with `rejectDatabaseEnvelope('auth', error)`.
  - It records `AUTH_LOGGED_OUT_EVERYWHERE` with a `success` or `failure` outcome.
  - On success only, it emits `USER_LOGGED_OUT` with `scope: 'everywhere'`.

## Relationships
- **`./revocation`** – `revokeFor` does the all-session revocation, which also moves the session epoch so issued access tokens die.
- **`../repository`** – `sessionRepository` provides `findByHash`, `removeFamily` and `removeFamilyByHash`.
- **`@infrastructure/security/hash-token`** – `hashToken` hashes credentials before lookup or removal.
- **`@modules/users` and `@modules/users/friends/account`** – `UserDocument` type and the account user service used to look up the user in `logoutEverywhere`.
- **`@infrastructure/http/response` and `@infrastructure/http/errors`** – `generateSuccess`, `generateReject`, the response types, and `rejectDatabaseEnvelope`.
- **`@infrastructure/observability/audit` and `../audit`** – `recordAudit` and the `accountAuditActions` constants.
- **`@infrastructure/observability/analytics` and `../analytics`** – `emitAnalyticsEvent`, `buildAnalyticsBase` and the `accountAnalyticsEvents` constants.
- **`@types`** – `CallerContext`, passed to the audit and analytics calls.

## Notes
- `sessionRevoke` reads `isOwnFamily` before deleting, because afterwards the credential no longer names anything.
- A stale session, someone else's session and an invented id all look the same (nothing removed), so no audit row is written for them.
- `logoutCurrentSession` authenticates by cookie alone, so analytics `distinctId` falls back to `'anonymous'`. Under PostHog these events don't attribute to a person.
- Both logout flows use the same event name and differ only by `scope`. This keeps one logout funnel.
- `logoutEverywhere` signs out the caller too, on purpose. It returns 401 rather than 404 for a missing user because `openapi.yaml` declares no 404 for `logoutAll`. Its failures come back as rejections, not 200s.
