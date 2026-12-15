---
source: src/modules/account/services/refresh.ts
source_sha256: f7a1473e3409b4b70019acaa51ee5d54b8b285c859ebc5bab0139be0e3ee43d0
context_sha256: 824185b1e0360116aa18a0d42ed98526a48865f007c392d51996a99171940c13
generated_at: 2026-12-14T11:23:25.090683+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/services/refresh.ts

## Purpose
Implements the refresh exchange: it trades a refresh token for a new access token, rotates the refresh token, and writes an audit record for every attempt. The rotation is done in `../session/jwt`. This file decides the outcome (missing, invalid, valid, or reused token) and records it.

## Key elements
- **`refreshAccessToken(refreshToken, context)`**: the only export. `refreshToken` is `string | undefined`, the cookie as found. It returns `Promise<RotatedSession>`, which holds the new access and refresh tokens and the refresh cookie's new `maxAge` for the controller to set.
  - On success it records `AUTH_TOKEN_REFRESHED` with outcome `success`.
  - On failure it records an audit entry with outcome `failure`, then rethrows the original error.
- **`MissingRefreshTokenError`** (private): rejected when no cookie is present. This lets the single `catch` handle a missing token and a rejected token together.
- **`failureReason(error)`** (private): maps a non-reuse failure to an audit reason:
  - `missing_token` for a missing cookie.
  - `session_idle` for a `TokenRejection` whose `reason` is `'idle'`.
  - `invalid_token` for anything else.

## Relationships
- **`../session/jwt`**: supplies `rotateRefreshToken`, `TokenReuseError`, `TokenRejection` and the `RotatedSession` type.
- **`@infrastructure/observability/audit`**: `recordAudit(context, {...})` writes the audit rows.
- **`../audit`**: supplies `accountAuditActions` (`AUTH_TOKEN_REFRESHED`, `AUTH_REFRESH_TOKEN_REUSE_DETECTED`).
- **`../metrics`**: `authRefreshReuseTotal` is incremented when reuse is detected.
- **`@types`** (`src/types/index.ts`, with `src/types/auth-context.ts` as a graph neighbor): supplies the `CallerContext` type.
- **`src/infrastructure/adapters/logger.ts`**: a graph neighbor, but this file does not use it directly.

## Notes
- Reuse of an already-rotated token (`TokenReuseError`) is audited under its own action, `AUTH_REFRESH_TOKEN_REUSE_DETECTED`. It is not folded into `invalid_token`. It also increments the reuse metric.
- Reuse audits carry `actorUserId` from `error.userId` and no `metadata`.
- Other failures use `actorUserId: 'anonymous'` and `metadata.reason`.
- `actorRole` is deliberately left at its default (`anonymous`). The request carried no verified access token, so admin status is not known.
- Errors are always rethrown after auditing, so callers still see the original failure.
