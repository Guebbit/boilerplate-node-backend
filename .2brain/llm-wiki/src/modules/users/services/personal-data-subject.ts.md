---
source: src/modules/users/services/personal-data-subject.ts
source_sha256: 760405c3359ba021b88c12ec4c0aca321717c7b5ce8acddd33fb7650622f1539
context_sha256: 910b9d8704524cdc2d762f901495fa4ee8bf14ae5f73eda743754bb7dbaadeda
generated_at: 2026-12-25T00:36:08.077118+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/services/personal-data-subject.ts

## Purpose
Builds the `PersonalDataSubject` (who an export or erasure is about) from a stored user account. Keeping this in one place means the account export and the erasure cascade hand every module the same subject.

## Key elements
- **`personalDataSubjectOf(user, erasedAt?)`**: synchronous mapper from a `UserDocument` to a `PersonalDataSubject`. It sets `userId` (stringified `_id`), `email`, `emailVerified` (true if `verifiedAt` is set), and `active` (defaults to `true` when unset). It adds `erasedAt` only when one is passed, for a repeat erasure on a restored database.
- **`erasureSubjectOf(user, erasedAt?, session?)`**: async. Starts from `personalDataSubjectOf`, then reads `pendingEmail` and `previousEmail` from the user repository and adds whichever are present. The optional `session` is the erasure's transaction.
- **`addressesOf(subject)`**: returns every address on the subject (`email`, `pendingEmail`, `previousEmail`). Empty values are dropped, each address is normalised with `normalizeEmail`, and duplicates are removed. Held jobs are matched against this list.

## Relationships
- Imports the `PersonalDataSubject` type from `src/kernel/registry.ts`, which defines the contract that each module's `personalData` section consumes.
- Imports `UserDocument` from `src/modules/users/model.ts`.
- Uses `userRepository` from `src/modules/users/repository.ts` to read the `select: false` email fields.
- Calls `normalizeEmail` from `src/infrastructure/persistence/normalize-email.ts`.
- Per its module doc, it is shared by the account export and the erasure cascade. The other neighbors (`src/modules/account/services/export-job.ts`, `src/modules/users/services/own-account.ts`, `src/modules/users/services/remove.ts`, `src/modules/users/services/index.ts`) are not referenced in this file's code.

## Notes
- `emailVerified` is there so a section that matches rows by address answers only for an account that proved the address, since anyone can sign up with a stranger's.
- Only the erasure subject carries `pendingEmail` and `previousEmail`. No export may match on them, because `pendingEmail` was never proved. That is why they sit in a separate function.
- Both extra addresses are `select: false` on the model, so `erasureSubjectOf` has to fetch them explicitly. The result of `personalDataSubjectOf` alone never includes them.
