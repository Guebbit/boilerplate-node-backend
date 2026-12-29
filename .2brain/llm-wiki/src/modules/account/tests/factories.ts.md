---
source: src/modules/account/tests/factories.ts
source_sha256: 25d14b283f38fe9c5846bde159684c689c309db2ea601adb895e4f83d63bbc2b
context_sha256: 4766599cd88311bf2d31f5ac41c15897d28392074926fb497340435718bd102d
generated_at: 2026-12-29T06:26:29.079562+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/tests/factories.ts

## Purpose
Test helpers for the account module's `sessions` and `verificationtokens` collections. They plant rows whose plaintext credential the test knows, read back the rows an account holds, and manipulate session and token state. They are plain functions over the module's own models and repositories. Suites in other modules can import them here instead of going through a repository the module barrel doesn't publish.

## Key elements
- **`plantToken(userId, type, plaintext, opts?)`** stores a one-time token through `verificationTokenRepository.issue`, the same upsert a real issue uses. `PlantedToken` options: `ttlMs` (default one hour, negative for expired), `sentAt`, `amr`, `epoch` and `address`. `epoch` is only written when `amr` is given.
- **`plantSession(userId, plaintext, opts?)`** creates a session row directly through `sessionModel`, hashing the plaintext. `PlantedSession` options: `familyId`, `mode` (default `jwt`), `ttlMs` (default one day), `startedAt`, `supersededAt`, `lastUsedAt` and `epoch` (default `0`). `purgeAt` is set to `expiresAt`.
- **Session reads:**
  - `sessionRowsOf` returns every row for an account, ordered by `_id`.
  - `sessionHashesOf` returns their token hashes.
  - `sessionRowFor` looks up a row by plaintext credential, however dead.
- **Token reads:**
  - `tokenRowsOf` returns every row for an account, ordered by `_id`.
  - `tokenHashesOf` returns their hashes.
  - `tokenTypesOf` returns their types.
  - `tokenRowOf` returns the row of one type.
- **Session removal:**
  - `dropAllSessions` calls `sessionRepository.removeAll`.
  - `dropSessionOf` calls `removeByHash` for one credential.
  - `reapDueSessions` deletes rows whose `purgeAt` has passed, standing in for the database TTL monitor.
- **`removeTokensOfKind`** removes tokens of one type via `verificationTokenRepository.removeOfTypes`.
- **`ageTokenSend(userId, type, ageMs)`** moves a token's `sentAt` into the past with a pipeline update, so a resend cooldown has run out.
- **`epochOfAccount(userId)`** reads the account's session epoch via `accountUserService.findByIdWithCredentials` and `epochOf`. It returns `0` if the account is missing.
- **`endSessions(cause, userId)`** wraps `revokeFor` from `services/revocation`.
- **`holdRestoreOpen()`** spies on `accountUserService.restorePreviousEmail` once and gates it with `gated()`. It returns `{ arrived, release }`.
- **`MintedSession` / `mintSession(userId, options?)`** opens a session through `activeStrategy().issue` with stubbed `Response` and `Request` objects. This skips the login's password and second-factor checks, so it works in both session modes. It returns a `bearer` header and a `cookie` header. The visible source ends inside this function.

## Relationships
- **`../model`** supplies `sessionModel`, `verificationTokenModel` and the `SessionDocument` type for direct inserts, queries and deletes.
- **`../repository`** supplies `sessionRepository` and `verificationTokenRepository`, plus the `SessionRow` and `VerificationTokenRow` types.
- **`@infrastructure/security/hash-token`**: `hashToken` converts plaintext into the stored digest.
- **`@domain-primitives/time`**: `DAY_MS` and `HOUR_MS` are the default lifetimes.
- **`../session/strategy`**: `activeStrategy`, `IssueOptions` and `SessionRequest` are used by `mintSession`.
- **`../domain/session-proof`** (`AMR`), **`../domain/epoch`** (`epochOf`) and **`../session-mode`** (`SessionMode`) are imported.
- **`../services/revocation`** and **`../domain/revocation`**: `revokeFor` and the `RevocationCause` type back `endSessions`.
- **`@kernel/cookies`**: `SESSION_COOKIE` is imported.
- **`@modules/users/friends/account`**: `accountUserService` is the user-side service used for epoch reads and the email-restore hold.
- **`@modules/users/tests/factories`**: `PLAIN_PASSWORD`, `REPLACEMENT_PASSWORD` and `userRepository` are imported.
- **`@tests/*`** helpers (`stub`, `http`, `cookies`, `gate`) are imported.
- **Contract tests** under `tests/contract/` (api, code-delivery, lifecycle, oauth) are neighbors in the dependency graph and presumably consume these helpers.

## Notes
- The planted rows are written straight to the models, except tokens, which go through the repository `issue` upsert. A one-live-link token kind therefore replaces any token the account already holds.
- `ageTokenSend` ages `sentAt` instead of faking a clock. It passes `updatePipeline: true` because Mongoose refuses array updates otherwise.
- `reapDueSessions` reads the possibly frozen clock, like the code under test.
- `holdRestoreOpen` uses `jest.spyOn`, so it only works inside a Jest environment.
