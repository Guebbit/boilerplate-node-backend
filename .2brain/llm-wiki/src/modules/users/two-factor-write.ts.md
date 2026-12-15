---
source: src/modules/users/two-factor-write.ts
source_sha256: aff72c02dcabed51213a49e2a373181d52ae8b083a6f221c2e182d06799c6dd4
context_sha256: 59031afc223a67ea30c63484683a593f5c79f23614196e933c90abefc2650bb3
generated_at: 2026-12-14T12:32:36.088510+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/two-factor-write.ts

## Purpose
Represents one account's two-factor-authentication write as plain data, then turns it into a single atomic MongoDB update. Instead of `save()`, which `$set`s the whole `twoFactorMethods` array as loaded, only what the request actually changed is written. This stops a stale TOTP `lastUsedStep` from being written back (a replay risk under RFC 6238 §5.2). It also stops concurrent requests that touch different methods from failing each other with version errors.

## Key elements
- `planTwoFactorWrite(user, options)`: diffs a loaded `UserDocument` into a `TwoFactorWrite`.
  - Entries that are new (no `_id`, or `$isNew`) go into `added` as whole records.
  - Existing entries with modified fields become `EntryChange`s. Empty changes are filtered out.
  - Account-level changes are added via `accountChanges`.
- `TwoFactorWrite`: the plan.
  - `changed`: per-entry changes.
  - `added`: whole new entries.
  - `dropped`: method names, or `'all'`.
  - `set` / `unset`: account-level fields.
  - `discardCodesIfDisarmed`: drop the backup codes and their salt if no entry is armed afterwards.
  - `mintCodes`: a first set of backup codes, stored only if the account holds none when the write lands.
- `EntryChange`: `{ id, set, unset }` for one existing entry, which is located by its own `_id`.
- `TwoFactorWriteOptions`: the extras a caller supplies beyond the diff (`dropped`, `discardCodesIfDisarmed`, `mintCodes`).
- `MintedBackupCodes`: `{ salt, digests }`.
- `TwoFactorWriteOutcome`: what the document holds after the write (`enabledAt`, `backupCodeSalt`, `backupCodeCount`). It is read back in the same atomic step.
- `markEntryWritten(entry)`: unmarks an entry's modified fields. It is used when the fields were written by another path.
- `settleTwoFactorWrite(user)`: after a write lands, unmarks all modified paths and sets `$isNew` to false on every entry, so the next plan starts from the current state.
- `isEmptyWrite(write)`: true when the plan changes nothing.
- Internal helpers:
  - `ENTRY_FIELDS`: the writable entry fields.
  - `changeOf`, `modifiedFieldsOf`, `wholeEntry`, `isNewEntry`.
  - `DERIVED_PATHS`: `twoFactorEnabledAt` and `authenticatorEnabledAt`.
- Aggregation-pipeline builders (the visible part of the file):
  - `literal`: wraps values in `$literal`.
  - `patched`: builds `$mergeObjects` plus `$unsetField` for one entry.
  - `methodsAfter`: builds the new method array. It filters out dropped methods and methods replaced by added entries, patches changed entries with `$map`/`$switch` on `_id`, then appends the new entries.
  - The `twoFactorWritePipeline` named in the module doc sits in the part of the file beyond what was visible, so its details are not covered here.

## Relationships
- `src/modules/users/model.ts`: provides the `UserDocument` and `TwoFactorMethodRecord` types (type-only imports). The planner uses the `UserDocument` API (`directModifiedPaths()`, `get()`, `modifiedPaths()`, `unmarkModified()`) and its `twoFactorMethods` array.
- `src/modules/users/repository.ts` and `src/modules/users/services/credentials.ts`: no direct imports are visible in this file. Any use of the plan or pipeline by them is not shown here.

## Notes
- `lastUsedStep` can only be unset by a write. `changeOf` never sets it, because claiming a TOTP step belongs to `claimTotpStep` alone.
- Account-level `twoFactorEnabledAt` and `authenticatorEnabledAt` are excluded from the plan on purpose. The database derives them from the array as stored at write time, because a copy's own value is a guess from what it loaded.
- `$isNew` and `directModifiedPaths` are read with `Reflect` because `TwoFactorMethodRecord` types the plain record, while the loaded array holds hydrated subdocuments.
- Mongoose arrays are copied to plain arrays (`plain`) before they are stored.
- `$unsetField` requires MongoDB 5.0+.
- `dropped: 'all'` empties the method array. Added entries replace any existing entry with the same method name.
- Design background is in `docs/modules/account-two-factor.md#concurrent-writes`.
