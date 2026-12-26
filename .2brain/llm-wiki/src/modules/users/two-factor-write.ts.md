---
source: src/modules/users/two-factor-write.ts
source_sha256: ac06e7b366cb892024872bbcd7bf2f8429eb1b02f8574b5bc85147a9d68fba31
context_sha256: 59031afc223a67ea30c63484683a593f5c79f23614196e933c90abefc2650bb3
generated_at: 2026-12-25T00:39:02.905217+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/two-factor-write.ts

## Purpose
Models one account's two-factor-auth write as plain data: a diff of what a request changed on its loaded user document, plus the helpers to turn that diff into a single atomic `updateOne` (an aggregation-pipeline update). It exists to replace `save()`, which `$set`s the whole `twoFactorMethods` array as loaded. That caused stale TOTP steps to be written back (RFC 6238 §5.2 replay) and made concurrent requests touching different methods fail each other with version errors.

## Key elements
- `planTwoFactorWrite(user, options)`: compares the loaded `UserDocument` against what the request modified and returns a `TwoFactorWrite`.
  - Existing entries that changed become `changed` (`EntryChange`: entry `id`, `set`, `unset`).
  - New entries (no `_id`, or Mongoose `$isNew`) become `added`, written whole.
  - Account-level modified paths go into `set` and `unset`.
  - `options` can pass `dropped` (method names, or `'all'`), `discardCodesIfDisarmed`, and `mintCodes`.
- `TwoFactorWrite`: the write description (`changed`, `added`, `dropped`, `set`, `unset`, `discardCodesIfDisarmed`, optional `mintCodes`).
- `EntryChange`, `MintedBackupCodes` (salt plus digests), `TwoFactorWriteOptions`: supporting types.
- `TwoFactorWriteOutcome`: what the document holds after the atomic step (`enabledAt`, `backupCodeSalt`, `backupCodeCount`).
- `markEntryWritten(entry)`: unmarks an entry's modified fields so the next plan does not resend them. Used when fields were written by another route.
- `settleTwoFactorWrite(user)`: after a write lands, unmarks all modified paths and sets `$isNew` to false on every entry.
- `isEmptyWrite(write)`: true when the write changes nothing.
- Internal helpers:
  - `ENTRY_FIELDS`: the entry fields a write may carry.
  - `changeOf` / `modifiedFieldsOf`: build an entry diff from `directModifiedPaths`, read via `Reflect`.
  - `wholeEntry`: converts a new entry to a plain record.
  - `accountChanges`: collects account-level changes.
  - `patched`: builds a `$mergeObjects` expression, plus `$unsetField` for unset fields.
  - `methodsAfter`: builds the pipeline expression for the resulting method array. It filters out dropped methods and methods replaced by added entries, patches changed entries by `_id` via `$map`/`$switch`, then appends new entries. The file excerpt ends partway through this function.

## Relationships
- `./model`: imports the types `UserDocument` and `TwoFactorMethodRecord`. The plan works on a `UserDocument` and reads and writes Mongoose document state through it (`directModifiedPaths()`, `get()`, `modifiedPaths()`, `unmarkModified()`).
- `./repository` and `./services/credentials`: no import appears in the visible portion. The header refers to `twoFactorWritePipeline`, `claimTotpStep` and `bumpSessionEpoch` as the pieces that build the pipeline, claim TOTP steps, and bump the session epoch. This excerpt does not show where they live or how these neighbors call this file.

## Notes
- `lastUsedStep` is in `ENTRY_FIELDS` but a write can only unset it, never set it (`settable`). Claiming a TOTP step is `claimTotpStep`'s job alone.
- `twoFactorEnabledAt` and `authenticatorEnabledAt` (`DERIVED_PATHS`) are excluded from account-level changes. The database derives them from the stored array, so a copy's own value is never sent.
- Entries are matched by their own `_id`, not by array position, so a concurrent re-order cannot misdirect an update.
- Values in the pipeline are wrapped in `$literal`, so strings starting with `$` are not read as field paths.
- `$unsetField` needs MongoDB 5.0+.
- `isNewEntry` and `modifiedFieldsOf` read Mongoose internals via `Reflect`, because `TwoFactorMethodRecord` types the plain record while the loaded array holds hydrated subdocuments.
- `isEmptyWrite` treats `dropped === 'all'` as non-empty.
