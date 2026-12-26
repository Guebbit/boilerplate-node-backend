---
source: src/modules/account/domain/revocation.ts
source_sha256: b4ae8cbcbef611b279ef213e1230afdd3ce63c6aa9c5678f3a16d38be77c2245
context_sha256: 4eabd87eb1c908db7df29195259bf7ad813a1c1dfd75c38cac0a6a18d9b234dc
generated_at: 2026-12-24T23:55:25.044245+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/domain/revocation.ts

## Purpose
A pure, I/O-free table of every way an account's sessions end (each "cause"). It records what each cause does and whether it announces `account.sessions_revoked`. `src/modules/account/services/revocation.ts` reads the table to act. The type of the event's reasons is derived from it, so the list of causes is never restated.

## Key elements
- **`RevocationRow`**: the shape of one cause's row:
  - `epoch`: `'with-write'` (the flow moves the session epoch in its own write) or `'own'` (`revokeFor` moves it in its own transaction).
  - `pending`: also purge one-time links and challenges issued under the old credential.
  - `announce`: tell `account.sessions_revoked` subscribers.
  - `callerKeeps`: the acting caller is re-minted in the same response.
  - `modes`: `'both'` or `'jwt'`.
- **`REVOCATION`**: the table itself, declared `as const satisfies Record<string, RevocationRow>` so literal types are kept. Causes:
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
- **`SessionsRevokedReason`**: the union of causes whose `announce` is `true`, derived at the type level.
- **`REASONS_MATCH_CONTRACT`**: a compile-time check, typed `SameMembers<SessionsRevokedReason, ContractedReason>` and set to `true`. If the derived reasons and the contract's `reason` enum (`asyncapi.domain-events.yaml`) differ in either direction, `tsc` fails.
- **`announces(cause)`**: a type guard that narrows a `RevocationCause` to `SessionsRevokedReason` by reading `REVOCATION[cause].announce`.

## Relationships
- Imports `SameMembers` and the contract's `SessionsRevokedReason` (aliased `ContractedReason`) from `@types`. The neighbors `src/types/index.ts` and `src/types/same-members.ts` provide these.
- `src/modules/account/services/revocation.ts` is the consumer that acts on the table.
- The module doc names `personal-tokens` and `api-keys` as subscribers to the announced event. Their `src/modules/personal-tokens/emails.ts` and `src/modules/api-keys/emails.ts` files are graph neighbors.
- `src/modules/account/domain/index.ts` is a neighbor in the same domain folder. `src/modules/account/events.ts` and `src/modules/account/services/password.ts` are also neighbors. No interaction with these three is visible in this file.
- Tests and fixtures: `src/modules/account/tests/unit/revocation-table.test.ts`, `src/modules/account/tests/integration/revocation-causes.test.ts`, and `src/modules/account/tests/factories.ts`.

## Notes
- Every cause ends every session of the account.
- `announce` has two distinct effects. `personal-tokens` revokes for every announcing cause. `api-keys` does the same except for `password-change`.
- `deactivation` and `deletion-scheduled` have `announce: false` and `epoch: 'with-write'`. The epoch is moved elsewhere (`users`' ban transaction, `scheduleOwnDeletion`), and these causes only purge pending links. For `deletion-scheduled`, `api-keys` hears `users`' own `user.deletion_scheduled` instead.
- `email-change-undo` moves the epoch in the restore's transaction, or alone if the restore fails.
- `refresh-reuse` is the only `jwt`-only cause, because refresh-token reuse exists only in `jwt` mode.
- `callerKeeps` is `true` only for `password-change` and `two-factor-change`.
- To add a cause, edit `REVOCATION`. The types follow, and the contract check fails until the contract enum matches.
