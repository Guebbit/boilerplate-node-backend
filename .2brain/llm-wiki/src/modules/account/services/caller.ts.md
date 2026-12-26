---
source: src/modules/account/services/caller.ts
source_sha256: c5f48e4829e425caa353d5b8bbfcb32612f7aeb61dfccb3441ec08ab094ed5b1
context_sha256: 17b07834054f2b993e9b73fe1f8c4032aa2802a6c46750b824ce3e1cfa71ff06
generated_at: 2026-12-24T23:58:36.752737+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/services/caller.ts

## Purpose
Shared opening helpers for account self-service flows: load the caller's own account or answer 401, read the account safely inside a credential-write transaction, and record account audit entries. A valid token for a since-deleted account is treated as unauthenticated (401), not 404, since the contract declares no 404 on these routes and `isAuth` behaves the same way.

## Key elements
- **`Epoched<T>`** – a `ResponseSuccess<T>` plus an `epoch: number`, the session epoch stored by the change's own write. The controller uses it to re-mint the caller's session and doesn't send it to the client.
- **`withOwnAccount(userId, action, load?)`** – loads the user and runs `action(user)`. It returns `generateReject(401, [])` if the account is missing. `load` defaults to `accountUserService.findByIdWithCredentials`, so `select: false` secrets are included.
- **`loadCurrentAccount(userId, sessionEpoch, session)`** – reads the account with credentials inside a write's transaction. It throws `MongooseError.DocumentNotFoundError` if the account is gone. It throws `StaleProofError` if `sessionEpoch` is `undefined`, and otherwise calls `assertProofCurrent(user, sessionEpoch)`, which refuses once sessions have ended. A change committing in between causes a write conflict, so the driver retries the callback and this read refuses on the retry.
- **`auditRefusedWrite(error, context, action)`** – returns `never`. If the error is a `StaleProofError`, it records a `failure` audit for `action`. It always rethrows the error, so other errors pass unrecorded.
- **`recordAccountAudit(context, userId, entry)`** – calls `isUnrestrictedCaller(userId)` and records the audit with `actorUserId = userId` and `actorRole` set to `admin` or `user`. The caller supplies the rest of the entry.

## Relationships
- Uses `generateReject` and the `ResponseReject`/`ResponseSuccess` types from `infrastructure/http/response`.
- Uses `recordAudit` and `AuditAction` from `infrastructure/observability/audit`.
- Uses `isUnrestrictedCaller` from `../roles` to decide the audit role.
- Uses `accountUserService` (`@modules/users/friends/account`) and `UserDocument` for loading users.
- Uses `assertProofCurrent` and `StaleProofError` from `../session/mint-guard`.
- The sibling services in the graph (account-deletion, email-change, export, login, oauth, password-reset, password, profile, reauth, two-factor-enrollment, two-factor-lockout, verification) are the neighbors listed for this file. The file itself doesn't show which helpers each one uses.

## Notes
- `recordAccountAudit` reads the role fresh after the action, because the action may change it (for example, verification promotes `unverified` to `customer`). Don't pass in a role computed beforehand.
- `loadCurrentAccount` throws `DocumentNotFoundError` so that `isLostRace` can recognise it. `isLostRace` is referenced in a doc comment but isn't defined in this file.
- `auditRefusedWrite` always throws. The thrown `StaleProofError` is expected to become a 401 further up.
