---
source: src/modules/account/session/session.ts
source_sha256: 1e63bf9286d0b0531fe4c119379962a3a51e68a3af8df1729be4ba5e2a2e3235
context_sha256: 46ae90896f20e27b516d63df8c44225667129da5d158f5d34478dd684e6a73e2
generated_at: 2026-12-25T00:04:55.085665+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/session/session.ts

## Purpose
A thin facade over the session subsystem. Controllers call these functions whenever a flow mints or re-mints a live session (login, signup, 2FA, OAuth callback, reauth, password change, factor change). Each function delegates to `activeStrategy()`, so controllers never need to know which session mode is active.

## Key elements
- `issueSession(request, response, userId, options)` mints a new session and sets its credential on the response. It returns `IssuedSession`, the credential fields for the response body. It can throw on persist or sign failure, `SecondFactorRequiredError` (first session on an account whose `amr` lacks the second factor), or `StaleProofError` (the account's epoch no longer matches `options.epoch`).
- `sessionSnapshotOf(request, userId)` reads what the caller's current session carries (`SessionSnapshot`). Call it **before** a change that deletes that session.
- `reissueSession(request, response, userId, options)` re-mints the caller's session and keeps its persistence. A remembered login stays remembered, and a browser-session login stays non-persistent. It is used for reauth and password change. `options` carries `amr`, `epoch` and an optional `snapshot`. It can throw `StaleProofError`.
- `remintSession(request, response, userId, amr, epoch, snapshot?)` re-mints the caller's session after a change that revoked all sessions, such as a 2FA factor change. It carries the caller's `amr` over unchanged. It is documented as never failing the response: a failed re-mint is logged and degrades to "sign in again".
- `sessionCredentialOf(request)` returns the credential string that names the caller's own session. A logout deletes it, and `current` is matched against it. It returns `undefined` when `request.credentialKind` is `'api_key'` or `'personal_token'`.
- `SessionCaller` is an internal type: `SessionRequest` plus `Request['get']`.

## Relationships
- `src/modules/account/session/strategy.ts` provides `activeStrategy()` and the types (`IssuedSession`, `IssueOptions`, `ReissueOptions`, `SessionRequest`, `SessionSnapshot`). Every function here forwards to a strategy method: `issue`, `snapshot`, `reissue`, `remint` or `credentialOf`.
- The account controllers listed as neighbors, under `src/modules/account/controllers/`, are the callers of these functions. They are login, login-2fa, login-restore, signup, OAuth callback, 2FA confirm/disable/method-remove, password-change, reauth, logout and delete-session.
- `src/modules/account/services/sessions.ts` is a graph neighbor. This file's content does not show how the two interact.
- `src/modules/account/tests/unit/session-credential.test.ts` is a graph neighbor, and its name suggests it covers `sessionCredentialOf`.

## Notes
- This file contains no session logic of its own beyond the `api_key`/`personal_token` check in `sessionCredentialOf`. That check applies in every session mode, because a key or personal token sent beside a session cookie is not treated as that session.
- Ordering matters: take `sessionSnapshotOf` before a change that deletes the session, then pass the snapshot to `reissueSession` or `remintSession`.
- Related docs are `docs/modules/account-sessions.md` and `docs/understand/sessions.md`.
