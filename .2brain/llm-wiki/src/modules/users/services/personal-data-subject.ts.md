---
source: src/modules/users/services/personal-data-subject.ts
source_sha256: f35f129de5704d9f9f324ce35d71255608656d48aa55e2a2e2b28e8e3f2cb32e
context_sha256: 910b9d8704524cdc2d762f901495fa4ee8bf14ae5f73eda743754bb7dbaadeda
generated_at: 2026-12-14T12:23:39.239697+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/services/personal-data-subject.ts

## Purpose
Builds the `PersonalDataSubject` (who an export or erasure is about) from a stored user account. Centralizing this means the account export and the erasure cascade give every module the same subject.

## Key elements
- **`personalDataSubjectOf(user, erasedAt?)`**: Synchronous. Returns `{ userId, email, emailVerified, erasedAt? }`. `emailVerified` is `Boolean(user.verifiedAt)`, so sections that match rows by address can answer only for accounts that proved the address. `erasedAt` is included only when passed, for a repeat erasure on a restored database.
- **`erasureSubjectOf(user, erasedAt?, session?)`**: Async. Starts from `personalDataSubjectOf` and adds `pendingEmail` and `previousEmail` when present. It reads them via `userRepository.findByIdWithEmailsInFlight`, optionally inside the erasure's transaction (`ClientSession`), because both fields are `select: false`.
- **`addressesOf(subject)`**: Returns the deduplicated, normalized list of the subject's `email`, `pendingEmail` and `previousEmail`, skipping empty values. It is used to match held jobs against an erased account.

## Relationships
- Imports the `PersonalDataSubject` type from `@kernel/registry` (`src/kernel/registry.ts`), which defines the subject shape that `personalDataSubjectOf` and `erasureSubjectOf` return.
- Uses `normalizeEmail` from `src/infrastructure/persistence/normalize-email.ts` in `addressesOf`.
- Takes `UserDocument` from `../model` (`src/modules/users/model.ts`), and calls `userRepository` from `../repository` (`src/modules/users/repository.ts`) to load the in-flight emails.
- The module doc names the account export and the erasure cascade as its consumers. `src/modules/account/services/export-job.ts`, `src/modules/users/services/own-account.ts`, `src/modules/users/services/remove.ts` and `src/modules/users/services/index.ts` are also graph neighbors, but this file's content doesn't show how they use it.

## Notes
- `pendingEmail` and `previousEmail` appear only on the erasure subject. The docs say no export may match on them, because `pendingEmail` was never proved.
- `erasureSubjectOf` makes a repository round trip. If the lookup returns nothing, it falls back to the base subject without those fields.
