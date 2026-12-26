---
source: src/modules/account/tests/factories.ts
source_sha256: 4a1759eecd6ccc60dbc193302c59161bdaaa0869f37d47540f5146aad256771a
context_sha256: 4766599cd88311bf2d31f5ac41c15897d28392074926fb497340435718bd102d
generated_at: 2026-12-25T00:05:24.626315+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/tests/factories.ts

## Purpose
Test helpers for the account module's `sessions` and `verificationtokens` collections. They plant rows whose plaintext credentials the test knows, and read back the rows an account holds. They are plain functions over the module's own models and repositories. Suites in other modules can use them without going through a repository the barrel doesn't publish.

## Key elements
- **`plantToken(userId, type, plaintext, opts)`**: stores a one-time token through `verificationTokenRepository.issue`, so one-live-link kinds replace the existing row. `PlantedToken` options are `ttlMs` (default 1 hour, negative gives an expired token), `sentAt`, `amr` and `epoch`. `epoch` is only written when `amr` is given.
- **`plantSession(userId, plaintext, opts)`**: creates a session row directly with `sessionModel.create`. `PlantedSession` options are `familyId`, `mode` (default `jwt`), `ttlMs` (default 1 day), `startedAt`, `supersededAt`, `lastUsedAt` and `epoch` (default 0). `purgeAt` is set to the expiry.
- **Session reads:**
  - `sessionRowsOf` returns every row for an account, ordered by `_id`.
  - `sessionHashesOf` returns the token hashes of those rows.
  - `sessionRowFor(plaintext)` finds a row by credential, however dead it is.
- **Token reads:**
  - `tokenRowsOf` returns every token row for an account, ordered by `_id`.
  - `tokenHashesOf` returns their hashes.
  - `tokenTypesOf` returns their types.
  - `tokenRowOf(userId, type)` returns the row of one kind, if any.
- **Session removal:**
  - `dropAllSessions` calls `sessionRepository.removeAll`.
  - `dropSessionOf(plaintext)` calls `removeByHash`.
  - `reapDueSessions` deletes rows whose `purgeAt` has passed. It stands in for the database TTL monitor.
- **`ageTokenSend(userId, type, ageMs)`**: moves a token's `sentAt` into the past with a pipeline update, so a resend cooldown expires without faking a clock.
- **`removeTokensOfKind`**: deletes tokens of one type via `verificationTokenRepository.removeOfTypes`.
- **`epochOfAccount(userId)`**: reads the account's session epoch via `accountUserService`. It returns `0` if the account is missing.
- **`endSessions(cause, userId)`**: ends sessions through `revokeFor`, the same path real flows use.
- **`holdRestoreOpen()`**: spies on `accountUserService.restorePreviousEmail` once and gates it. It returns `{ arrived, release }` so a test can hold the email undo at its restore step.
- **`mintSession(userId, options)`**: opens a session through `activeStrategy().issue`, using stubbed `Request` and `Response` objects. The result is a `MintedSession` with a `bearer` header and a `cookie` header. This works in both `jwt` and `cookie` modes. `options` is `Partial<IssueOptions>`, and `epoch` defaults to the account's current epoch.

## Relationships
- Uses `../model` (`sessionModel`, `verificationTokenModel`, `SessionDocument`) and `../repository` (`sessionRepository`, `verificationTokenRepository`, `SessionRow`, `VerificationTokenRow`).
- Hashes plaintext with `hashToken` from `@infrastructure/security/hash-token`.
- Takes `HOUR_MS` and `DAY_MS` from `@domain-primitives/time`.
- Uses `epochOf` from `../domain/epoch`, `AMR` from `../domain/session-proof`, and `RevocationCause` from `../domain/revocation`.
- Calls `revokeFor` from `../services/revocation`.
- Gets `activeStrategy`, `IssueOptions` and `SessionRequest` from `../session/strategy`, and `SessionMode` from `../session-mode`.
- Imports `SESSION_COOKIE` from `@kernel/cookies`.
- Reaches the users module through `@modules/users/friends/account` (`accountUserService`) and `@modules/users/tests/factories`.
- Uses shared test utilities `@tests/stub`, `@tests/http`, `@tests/cookies` and `@tests/gate`.
- The contract suites under `tests/contract/` (api, code-delivery, lifecycle, oauth) sit next to this file in the graph.

## Notes
- `plantSession`'s doc says `purgeAt` follows the real rule. The body always sets `purgeAt` to `expiresAt`, and `supersededAt` is only stored as given.
- `reapDueSessions` reads the possibly frozen clock (`new Date()`), like the code under test.
- `ageTokenSend` passes `{ updatePipeline: true }`, because Mongoose rejects an array update without it.
- `holdRestoreOpen` uses `jest.spyOn`, so it only works under Jest.
