---
source: src/modules/account/domain/revocation.ts
source_sha256: d7720db81066ef1c689953c43b997c8e2c155704bd7c089b54a7c0fde24a2205
context_sha256: 4eabd87eb1c908db7df29195259bf7ad813a1c1dfd75c38cac0a6a18d9b234dc
generated_at: 2026-12-29T06:17:51.794489+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/domain/revocation.ts

## Purpose
A pure, I/O-free table describing every way an account's sessions end (each "cause"): what the cause does and whether it announces `account.sessions_revoked` to subscribers. `services/revocation.ts` reads the table to act, and the type of event reasons is derived from it so no list is restated. See `docs/modules/account-sessions.md#revocation`.

## Key elements
- **`RevocationRow`**: the shape of one cause. Every cause ends every session of the account.
  - `epoch`: `'with-write'` means the flow moves the session epoch in its own write. `'own'` means `revokeFor` moves it in its own transaction.
  - `pending`: also purge the one-time links and challenges issued under the old credential.
  - `announce`: notify `account.sessions_revoked` subscribers.
  - `callerKeeps`: the acting caller is re-minted in the same response.
  - `modes`: `'both'` or `'jwt'`.
- **`REVOCATION`**: the table, declared `as const satisfies Record<string, RevocationRow>` so the literal types are preserved. Its causes are:
  - `password-change`
  - `password-reset`
  - `logout-all`
  - `email-change-confirm`
  - `email-change-undo`
  - `two-factor-change`
  - `deactivation`
  - `deletion-scheduled`
  - `refresh-reuse`
- **`RevocationCause`**: `keyof typeof REVOCATION`.
- **`SessionsRevokedReason`**: the union of causes whose `announce` is `true`. These are `password-change`, `password-reset`, `logout-all` and `email-change-undo`.
- **`REASONS_MATCH_CONTRACT`**: a compile-time check, typed `SameMembers<SessionsRevokedReason, ContractedReason>` and set to `true`. If the announcing causes and the contract's `reason` enum (`asyncapi.domain-events.yaml`) differ in either direction, `tsc` fails.
- **`announces(cause)`**: a type guard that returns `REVOCATION[cause].announce` and narrows the cause to `SessionsRevokedReason`.

## Relationships
- `services/revocation.ts` reads the table to perform revocations. The header comment names it as the consumer.
- `@types` (`src/types/index.ts`, with `same-members.ts`) supplies `SameMembers` and the contract's `SessionsRevokedReason`, which is imported as `ContractedReason`.
- Subscribers to `account.sessions_revoked` are described in the comments. `personal-tokens` revokes for every announcing cause. `api-keys` does the same for every announcing cause except `password-change`.
- The remaining neighbors are `domain/index.ts`, `events.ts`, `services/password.ts`, the test factories and the two revocation tests. They are presumably consumers or re-exporters of this table, but the file itself doesn't show how they use it.

## Notes
- `password-change` and `two-factor-change` set `callerKeeps: true`, so the acting caller is re-minted in the same response. No other cause does.
- `refresh-reuse` is the only cause limited to `jwt` mode, and it moves the epoch itself (`epoch: 'own'`). `logout-all` is the only other `'own'` cause, and it applies to both modes.
- A cause can move the epoch elsewhere and still be marked `'with-write'`:
  - `deactivation`: the ban moves the epoch in `users`' transaction. This cause only purges the leftover links.
  - `deletion-scheduled`: `users` moves the epoch in `scheduleOwnDeletion`'s transaction.
  - `email-change-undo`: it moves the epoch in the restore's transaction, or alone if the restore fails.
- `deletion-scheduled` doesn't announce on purpose. The owner asked for it and their keys keep working. `api-keys` hears `users`' own `user.deletion_scheduled` instead.
- To change which causes announce, edit the `announce` flag. The type and the contract check follow from it, and `tsc` fails until the asyncapi enum agrees.
