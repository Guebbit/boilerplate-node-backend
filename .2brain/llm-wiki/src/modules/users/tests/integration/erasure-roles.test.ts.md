---
source: src/modules/users/tests/integration/erasure-roles.test.ts
source_sha256: 8de07ba4650b7b02f32b37a9fdb1f2850246c37fcfceb0e0ac2ba64dd3bd6079
context_sha256: 4a6d7358f0d6e4d5a63918fb12fddb7a3a0c68867d9e5875a1170f79b612f3a8
generated_at: 2026-12-14T12:27:13.326267+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/users/tests/integration/erasure-roles.test.ts

## Purpose
Integration test verifying that hard-deleting a user account removes the account's roles in the same transaction, via the `access` module's own erase hook. It drives the delete over HTTP so the real module list builds the erase hooks, as in a deployment.

## Key elements
- `setupTestDb()`: called at module level to prepare the test database.
- `bootErasers`: snapshot of `personalDataErasers()` taken at load, i.e. the hooks registered at app boot.
- `afterEach`: restores the boot hooks with `setPersonalDataErasers(bootErasers)` after any case that swaps them.
- `failingEraser`: a `PersonalDataEraser` that rejects with `'a later hook failed'`. It simulates a later module's hook failing after `access`'s has run.
- Test "removes the role it holds, with the account":
  - An admin deletes a `support` user via `DELETE /users/:id?hardDelete=true`.
  - It expects a 204 response, empty `accessService.membershipsOf`, and `userRepository.findById` returning a null result (the account is gone).
- Test "keeps its roles when a later step of the erasure fails and the account stays":
  - It appends `failingEraser` after the boot hooks and issues the same delete.
  - It expects a status of 500 or higher, the user still present, and exactly one membership remaining.

## Relationships
- `@tests/http` (`tests/support/http.ts`): provides `api()` and `authenticateAs('admin')` for authenticated HTTP requests.
- `@tests/setup-test-db` (`tests/support/setup-test-db.ts`): provides `setupTestDb`.
- `@modules/users/tests/factories`: provides `createUser({}, 'support')` and `userRepository` (the repository from `src/modules/users/repository.ts`).
- `@modules/access`: provides `accessService`, used to check role memberships.
- `../../erasure-registry`: provides `personalDataErasers` and `setPersonalDataErasers`, used to read and swap the registered hooks.
- `@kernel/registry`: provides the `PersonalDataEraser` type.

## Notes
- The second test checks atomicity. Because a later hook fails, the whole erasure must roll back. The account and its role membership must both survive, so roles are never removed ahead of the account.
- Tests that call `setPersonalDataErasers` rely on the `afterEach` restore. A new case that swaps hooks without it would leak state into later tests.
