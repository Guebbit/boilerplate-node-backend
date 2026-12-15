---
source: src/modules/account/domain/revocation.ts
source_sha256: 7e3882725fde6b1446ca8b8f5ba2806b788f3cd16b848a5b9ef286033df39e61
context_sha256: 67a9b562c7f7e3b8a7b4ab7152d49d33b9db738de5883abecd0f230172132008
generated_at: 2026-12-14T11:13:24.989919+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/domain/revocation.ts

## Purpose
Defines, as a pure table with no I/O, every way an account's sessions end and what each cause does and tells subscribers. `src/modules/account/services/revocation.ts` reads the table to act. The type of reasons that `account.sessions_revoked` events can carry is derived from it, so no list is restated elsewhere.

## Key elements
- `RevocationRow` (interface): the shape of one cause. Every cause ends every session of the account. Fields:
  - `epoch`: `'with-write'` means the credential's own write moves the session epoch. `'own'` means `revokeFor` moves it in its own transaction.
  - `pending`: also purge the one-time links and challenges issued under the old credential.
  - `announce`: notify `account.sessions_revoked` subscribers.
  - `callerKeeps`: the acting caller is re-minted in the same response.
  - `modes`: `'both'` or `'jwt'`.
- `REVOCATION` (const): the table, declared `as const satisfies Record<string, RevocationRow>` so literal types are kept. Causes: `password-change`, `password-reset`, `logout-all`, `email-change-confirm`, `email-change-undo`, `two-factor-change`, `deactivation`, `deletion-scheduled`, `refresh-reuse`.
- `RevocationCause`: the union of the keys of `REVOCATION`.
- `SessionsRevokedReason`: the causes whose `announce` is literally `true`. These are the causes a subscriber treats as a compromise.
- `REASONS_MATCH_CONTRACT`: a compile-time assertion, `SameMembers<SessionsRevokedReason, ContractedReason>`, set to `true`. It fails `tsc` if the announced causes and the contract's `reason` enum (`asyncapi.domain-events.yaml`) differ in either direction.
- `announces(cause)`: a type guard returning `REVOCATION[cause].announce`, which narrows a cause to `SessionsRevokedReason`.

## Relationships
- `src/modules/account/services/revocation.ts` reads the table to decide each cause's behavior.
- `@types` (`src/types/index.ts`, `same-members.ts`) supplies `SameMembers` and the contract's `SessionsRevokedReason`, used for the drift check.
- Comments name `users` (`scheduleOwnDeletion`'s save, and a ban) as the places that move the epoch for `deactivation` and `deletion-scheduled`. They also name `api-keys` as the subscriber that revokes what was minted.

## Notes
- Only `password-reset`, `logout-all`, and `email-change-undo` announce. They are the causes in `SessionsRevokedReason`.
- `deactivation` and `deletion-scheduled` are marked `with-write` because `users` moves the epoch in its own save. `deactivation` only purges leftover links. `deletion-scheduled` deliberately announces to nobody, because the owner asked for it and the suspended keys return with the account.
- `refresh-reuse` is the only cause limited to `jwt` mode.
- `password-change` and `two-factor-change` are the only causes where `callerKeeps` is true.
- Changing `announce` for a cause changes the derived type. If the AsyncAPI enum doesn't change with it, the build breaks.
