---
source: src/modules/account/services/two-factor-enrollment.ts
source_sha256: 8b17cf535d46f1cc623e2679b524e16a81dddf909c3aef0664894ab2f90a6ecf
context_sha256: 687bb7b4645cf8a5c8178dccdc3a4577c2660c6d2d0923f65c2b4ee042c2e1e3
generated_at: 2026-12-25T00:01:28.642972+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/services/two-factor-enrollment.ts

## Purpose
Account-side service for managing second factors: reporting status, starting enrollment of a method, arming it, removing one or all, and minting backup codes. It decides which method entry to load and when the account-level flag flips. Each method's own rules live in `../two-factor/registry`.

## Key elements
- `twoFactorStatus(userId)` — backs `GET /account/2fa`. Returns whether 2FA is enabled, the armed methods (with `enrolledAt`), the methods still available (with eligibility), the number of backup codes remaining, and `factorsOff: true` once `mfaTotalFailures` reaches `MFA_MAX_TOTAL_FAILURES`. Entries that are still pending are not listed.
- `setupTwoFactorMethod(userId, method, code, context)` — backs `POST /account/2fa/methods/{method}/setup`. It handles these cases:
  - An unknown method gets a 404.
  - An ineligible method gets a 422.
  - An armed delivered method gets a 422 before any code is checked.
  - If no factor is armed yet, setup begins directly.
  - Otherwise a code from an armed factor, or a backup code, is required and verified first.
  - The result is wrapped in an audit entry (`AUTH_2FA_SETUP`) that records whether a backup code was the proof.
- `beginReplace` (private) — restarts an armed authenticator app. The handler mints the new secret into a scratch entry. It is stored as `pendingAuthenticator` beside the armed `totp` entry, which is left untouched. A lost race returns a 422 (`not-enabled`).
- `writeRemoval` (private) — removes factors in a single outbox transaction. It reloads the current account, bumps the session epoch, writes the two-factor outcome, and adopts the outcome onto the in-memory user only after the commit. It returns the stored epoch in milliseconds.
- `entryFor` (private) — finds an account's entry for a method, or pushes an empty one and reads it back so the handler gets the Mongoose subdocument.
- `isArmedAuthenticator` (private) — true for a `totp` entry that has `enrolledAt`.
- `PENDING_AUTHENTICATOR_TTL_MS` — 10 minutes, the window for confirming a replacement authenticator.

The visible part of the file also references a `beginSetup` helper. The content shown ends partway through its documentation.

## Relationships
- **`../two-factor`** (registry and helpers) — supplies the method handlers (`twoFactorMethod`, `availableTwoFactorMethods`), the failure limit (`MFA_MAX_TOTAL_FAILURES`), and the code and backup-code utilities that are imported.
- **`./two-factor-outcomes`** — provides `armedEntries`, `audited`, `summarize`, `deliverArmedCode`, `notifyChange`, `tooSoon`, `rejectWrongCode` and the `ProofNote` type.
- **`./two-factor-lockout`** — `verifyArmedFactor`, `settleVerdict` and `withVerifiedCode` check the proof code and apply lockout accounting.
- **`./caller`** — `withOwnAccount` and `loadCurrentAccount` load the caller's account. `loadCurrentAccount` is checked against the session epoch inside the removal transaction.
- **`./revocation`** — `revokeFor` is imported.
- **`@modules/users` and its account friend** — `accountUserService` bumps the session epoch, writes and adopts two-factor outcomes, and sets the pending authenticator. `UserDocument` and `TwoFactorMethodRecord` are types from the users module.
- **`src/modules/access/index.ts`** — `accessService` is used to look up the account's roles against `DEPLOYMENT_TENANT_ID` (`src/kernel/access/tenant.ts`), which checks whether the account holds a staff role.
- **`src/kernel/outbox.ts`** — `announceInTransaction` writes the `ACCOUNT_AUTHENTICATOR_REMOVED` event (from `src/modules/account/events.ts`) atomically with the removal.
- **`src/modules/account/audit.ts`** — `accountAuditActions` supplies the audit action names.
- **`src/infrastructure/runtime/database.ts`** — `withTransaction` is imported.
- **`src/infrastructure/http/response.ts` and `errors.ts`** — `generateSuccess` and `generateReject` build responses, and `rejectDatabaseEnvelope('auth', …)` converts database errors.
- **`src/infrastructure/persistence/versioning.ts`** — `isLostRace` detects concurrent modification.
- **`src/infrastructure/i18n/index.ts`** — `t()` provides the user-facing messages.
- **`src/domain-primitives/time.ts`** — `MINUTE_MS` is used for the pending-authenticator TTL.

## Notes
- The authenticator-removed event is emitted only when the last armed authenticator app of an account holding a staff role is removed. The file comment says nothing subscribes to it on core.
- In `writeRemoval`, the roles are read inside the transaction callback before the update, which may be retried. The in-memory user is adopted only after the commit. A failing outbox insert aborts the whole removal.
- Removal and the session epoch bump happen in the same transaction, so old sessions cannot stay live after a removal.
- Replacing an armed authenticator disarms nothing until the confirm step swaps in the new secret. An abandoned replace leaves the working app in place.
- An armed delivered method (such as email) cannot be re-enrolled, because its code goes to the same address either way.
- The setup route expects fresh critical auth from its route guard. Once any factor is armed, changing factors also requires a factor code or backup code.
