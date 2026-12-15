---
source: src/modules/users/services/image.ts
source_sha256: 67835f8433854ea66daf9bc5bd6027aa7186a97b567f1afeef17f40e1eb7b065
context_sha256: a831880813205ee42eac947037720f5f28c62102c6aa18f952107466dad1239a
generated_at: 2026-12-14T12:22:42.882274+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/services/image.ts

## Purpose
Hands off a just-persisted user to the image digest queue. If the user's write carried a pending image upload, this file enqueues the digest job. It runs after the transaction commits, so a queue failure can't undo the saved user.

## Key elements
- `enqueueIfPending(user: UserDocument): Promise<UserDocument>` is the file's only export.
  - It wraps `enqueueIfImagePending(user, 'users', userRepository.writebackImage)` in `afterCommit`, under the label `'image enqueue'`.
  - It passes `{ userId: String(user._id) }` as log context.
  - It passes `user` to `afterCommit` as the value to return, and the function returns a `Promise<UserDocument>`.

## Relationships
- **`src/infrastructure/adapters/image.worker.ts`**: supplies `enqueueIfImagePending`, which decides what to do with `pendingImageKey`. This file only calls it, with the `'users'` identifier and the repository's `writebackImage` callback.
- **`src/infrastructure/runtime/after-commit.ts`**: supplies `afterCommit`, which defers the enqueue until the commit has happened and handles failures.
- **`src/modules/users/repository.ts`**: supplies `userRepository`, whose `writebackImage` is passed to the worker as the writeback callback.
- **`src/modules/users/model.ts`**: supplies the `UserDocument` type.
- **`src/modules/users/services/create.ts`**, **`src/modules/users/services/update.ts`** and **`src/modules/users/friends/account.ts`** are listed as graph neighbors. Their call sites are not visible in this file.

## Notes
- Failures are logged and the saved user is still returned. The account exists either way, and the placeholder image waits for the quarantine reaper.
- `pendingImageKey` is only set while the queue looked ready at upload time (see `quarantineUploadedImages`).
