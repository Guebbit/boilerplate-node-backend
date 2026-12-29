---
source: src/modules/account/services/caller.ts
source_sha256: c5f48e4829e425caa353d5b8bbfcb32612f7aeb61dfccb3441ec08ab094ed5b1
context_sha256: d9b41f401736b29b65d6c1864be529a2b58c5b6b6051e361bcf99a4cb1c080ec
generated_at: 2026-12-29T06:21:40.341823+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/services/caller.ts

## Purpose
Shared opening helpers for the account module's self-service flows: load the caller's own account (or answer 401), re-read it safely inside a credential write's transaction, and write audit entries with a consistent actor role. A verified token for a since-deleted account is treated as unauthenticated (401), not 404. The route contract declares no 404, and `isAuth` handles the same case the same way.

## Key elements
- **`Epoched<T>`**: type for `ResponseSuccess<T> & { epoch: number }`. It carries the session epoch that the change's own write stored. The controller uses it to re-mint the caller's session and does not send it on the wire.
- **`withOwnAccount(userId, action, load?)`**: loads the user and runs `action(user)`. If the user is missing, it returns `generateReject(401, [])`. `load` defaults to `accountUserService.findByIdWithCredentials`, so `select: false` secrets are included.
- **`loadCurrentAccount(userId, sessionEpoch, session)`**: reads the account with credentials inside a write's transaction (`ClientSession`).
  - It throws `MongooseError.DocumentNotFoundError` if the account is gone.
  - It throws `StaleProofError` if `sessionEpoch` is `undefined`.
  - Otherwise it calls `assertProofCurrent(user, sessionEpoch)`, which refuses when the sessions have ended since the request was let in.
  - The write targets the same document. A change that commits in between causes a write conflict, the driver retries the callback, and this read then refuses.
- **`auditRefusedWrite(error, context, action)`**: always rethrows `error`. If it is a `StaleProofError`, it first records a `failure` audit entry for `action`. Any other error passes unrecorded.
- **`recordAccountAudit(context, userId, entry)`**: calls `recordAudit` with `actorUserId` set to `userId` and `actorRole` set to `'admin'` or `'user'`. The role comes from `isUnrestrictedCaller(userId)`, which is read fresh at call time. The comment's example is that a verification promotes `unverified` to `customer`.

## Relationships
- **`@infrastructure/http/response`**: provides `generateReject`, `ResponseReject` and `ResponseSuccess`, used for the 401 and for typing results.
- **`@infrastructure/observability/audit`**: provides `recordAudit` and `AuditAction`.
- **`../roles`**: `isUnrestrictedCaller` determines the audit actor role.
- **`../session/mint-guard`**: `assertProofCurrent` and `StaleProofError` (imported here, not in the neighbor list).
- **`@modules/users/friends/account`**: `accountUserService.findByIdWithCredentials` loads the account.
- **Sibling services** (`login`, `password`, `password-reset`, `profile`, `reauth`, `oauth`, `export`, `account-deletion`, `email-change`, `email-change-undo`, `two-factor-enrollment`, `two-factor-lockout`): they are graph neighbors of this file. This file's own doc comment says it is the opening that every self-service flow shares. The file itself does not show which of them use which helper.

## Notes
- `loadCurrentAccount` expects its caller to be a transactional write that retries on conflict. The doc comment points to `isLostRace`, which recognises its `DocumentNotFoundError`.
- `recordAccountAudit` returns a `Promise<void>`. The role is deliberately not taken from a value computed before the action.
