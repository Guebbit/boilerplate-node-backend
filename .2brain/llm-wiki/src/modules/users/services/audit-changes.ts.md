---
source: src/modules/users/services/audit-changes.ts
source_sha256: 4fc6ba95d7eecfa7771a075fa432a9ae45f33a8437d3d6a1596ed6bc42a3f065
context_sha256: 869430fbe392521b61a6735a455a13d7f0ba3276e54677dc96afcfd9c3eb9aba
generated_at: 2026-12-14T12:21:37.975356+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/services/audit-changes.ts

## Purpose
Builds the field-level diff that an account edit stores in its audit row. It serves both the admin edit and the owner's own profile edit. It also fixes which fields are recorded by value and which only by name. The audit collection is append-only and never scrubbed on erasure, so this is a privacy decision.

## Key elements
- `userAuditChanges(user, data)` is the only export. It takes the loaded `UserDocument` and a change-set. It returns an `AuditChanges` object to use as the audit row's `metadata`, which is `{}` when no audited field moved. It delegates the diffing to the shared `auditChanges` helper.
- `USER_AUDITED_FIELDS` is the privacy policy, typed as `AuditedFields<UserAuditedKey>`:
  - `valued` fields have their values recorded: `locale`, `analyticsConsent`.
  - `named` fields have only their names recorded: `username`, `email`, `phone`, `website`, `imageUrl`.
- `UserAuditedKey` is the union of fields either edit can move. It is a type only and is not exported.

## Relationships
- `src/infrastructure/observability/audit-changes.ts` (imported as `@infrastructure/observability/audit-changes`) supplies `auditChanges`, `AuditChanges` and `AuditedFields`. This file supplies the user-specific field policy and the "before" snapshot.
- `src/modules/users/model.ts` (imported as `../model`) supplies the `UserDocument` type for the loaded account.
- `src/modules/users/services/update.ts` and `src/modules/users/friends/account.ts` are neighbors in the graph. This file does not import them. The header comment says the admin edit and the owner's profile edit both use it, so they are presumably its callers.

## Notes
- Call it before the change is assigned to the document. The document is updated in place, so calling it afterwards would diff the new values against themselves.
- In `data`, an absent key leaves the field alone and `null` clears it.
- `phone` is stored encrypted with a random IV, so equal numbers never compare equal. The "before" snapshot uses the placeholder `'<set>'` when a phone exists and `undefined` otherwise. Sending a number therefore counts as a change, and clearing an unset phone does not. The phone is not decrypted for the diff, so an audit row can never fail an edit.
