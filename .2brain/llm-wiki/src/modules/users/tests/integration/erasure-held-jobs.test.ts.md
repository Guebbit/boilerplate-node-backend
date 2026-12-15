---
source: src/modules/users/tests/integration/erasure-held-jobs.test.ts
generated_at: 2026-12-14T12:27:01.885261+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/tests/integration/erasure-held-jobs.test.ts

## Purpose
Integration tests for the `jobs` step of the account-erasure cascade. A job held while the broker was down carries an email address rather than a user id. Hard-deleting a user must therefore find that user's held jobs by address, in any status and anywhere in the payload, and must leave other people's jobs alone.

## Key elements
- `setupTestDb()`: sets up the test database for the suite.
- `mailTo(to, extra?)`: builds a `worker.email.send` payload (`request.to`, `templateName: 'welcome'`, empty `data`). `extra` is spread over the defaults.
- `heldPayloads()`: reads every row from `jobModel` and returns the plain `payload` values.
- `hardDelete(id)`: calls `userService.removeById(id, true, callerContextAs('admin'))`, which is the administrator's hard delete.
- Test cases, all inside `describe('erasing an account removes the jobs held for it')`:
  - Removes pending and dead jobs, whatever the casing of the address.
  - Finds the address in `request.replyTo` and in template `data` free text, not only in `to`.
  - Finds the user's pending-change address (`pendingEmail`) and the address they replaced (`previousEmail`).
  - Leaves other people's jobs alone, including lookalike addresses that merely contain the erased one: `abob@example.com`, `bob@example.com.au`, `bob@example.company`, and an unrelated address.
  - Removes a job an older release queued with `request.attachments`.
  - Keeps the jobs if the later document delete fails. This test mocks `userRepository.deleteOne` to reject once and checks that the job and the user both remain.
  - Finds the address in free text after a newline or a tab (`it.each`).
  - Removes a job parked dead through `parkJob`, not only one whose status was set by hand.

## Relationships
- `src/infrastructure/persistence/job-store.ts`: supplies `jobModel` (queried and updated directly), `holdJob` (creates held jobs) and `parkJob` (parks a job dead).
- `src/modules/users/services/index.ts`: `userService.removeById` runs the erasure cascade under test.
- `src/modules/users/repository.ts`: `userRepository.deleteOne` is spied on to simulate failure, and `findById` confirms the user survives.
- `src/modules/users/model.ts`: `userModel.updateOne` sets `previousEmail` directly.
- `src/modules/users/tests/factories.ts`: `createUser` creates users with given `email` and `pendingEmail`.
- `tests/support/callers.ts`: `callerContextAs('admin')` supplies the caller context.
- `tests/support/setup-test-db.ts`: provides `setupTestDb`.
- `src/infrastructure/surfaces/create-delete-controller.ts`: not imported or referenced in this file.

## Notes
- Other than the `deleteOne` spy, the real erasers run, so the failure test checks the jobs step against real behavior.
- `previousEmail` is set with a direct `userModel.updateOne` because, per the inline comment, only a completed email change writes it. The factory can't override it.
- The "dead" status in the first test is forced with `jobModel.updateOne({}, { $set: { status: 'dead' } })`. The last test uses `parkJob(row, 'refused')` instead.
- The job-keeping assertion in the failure test only checks that one job remains (`toHaveLength(1)`).
