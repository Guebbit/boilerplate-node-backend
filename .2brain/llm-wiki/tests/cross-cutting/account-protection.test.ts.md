---
source: tests/cross-cutting/account-protection.test.ts
source_sha256: 01e17faabbfbeddba9e69137b754a0b00fb7e3f93c8a256f3b9a3b82f67b89d5
context_sha256: cbc348f294878f2a760c6b1137000fcb7117d91baeb45909f7d56284e8f38c47
generated_at: 2026-12-14T12:52:27.087975+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/cross-cutting/account-protection.test.ts

## Purpose
End-to-end test, run through the real app and a real database, of how staff accounts are protected. A holder of a users key (e.g. `update:User`, `ban:User`) may change a plain customer's account. Changing an account that holds a staff role also requires `assign:Role`, which among the preset roles only the administrator has, and which no API key can hold. The file checks this rule for every protection row, every caller role and every kind of target account.

## Key elements
- `TENANT_ROLES`: `PRESET_ROLES` filtered to tenant-scoped, assignable roles. These are the roles a person can log in as.
- `holdersOf(key)`: the role names that hold a permission key. Each is a caller for that row.
- `managesRoles(role)`: true if the role holds `assign:Role`.
- `outcomeOf(response)`: reduces a response to `ROLE_MANAGEMENT_REQUIRED`, `refused:<code>` (401 or 403 for any other reason), or `passed`.
- `send(bearer, request)`: issues the row's request with an `Authorization` header and a random `Idempotency-Key`.
- `inCapitalsOf(request, owner)`: uppercases the account id in the URL. It first asserts that uppercasing actually changes the id.
- `runRow(row, callerRole, inCapitals)`: authenticates as the role and creates five targets. These are a customer, a staff account (`support`), an admin, a platform-only account (`operator`) and the caller's own account (`self`). It sends the row's request against each and compares the outcomes to the expected map. A role manager passes everywhere. Everyone else passes only for the customer.
- Main `describe` block: for each `PROTECTION_ROWS` entry, it runs these checks:
  - At least one role holds the key.
  - Each holder gets the expected outcomes.
  - Holders that cannot manage roles are retried with the id in capitals.
  - A plain `customer` caller is refused with `refused:FORBIDDEN`. This shows the refusal comes from the key, not from the protection.
- `KEY_MINTABLE` and `patchAsKey`: only `update:User` and `ban:User` can be minted into an API key. `delete:User` is session-only. `patchAsKey` sends `PATCH /users/:id` with a key.
- API-key `describe` block:
  - A key with `update:User` reaches a customer but is refused an admin.
  - A key is refused its own minter, in both normal and capitalized id spellings, for each mintable row.
  - A `ban:User` key cannot deactivate an admin whose id is typed in capitals, and the admin stays `active`.
  - Minting a key with `update:User` plus `assign:Role` fails with `mint failed in test setup`.

## Relationships
- `src/kernel/permissions.ts`: supplies `PRESET_ROLES`, which determines the callers and who counts as a role manager.
- `tests/support/account-protection-rows.ts`: supplies `PROTECTION_ROWS` (each with `key`, `route` and `prepare(owner)`), `createOwner` and the `Owner`, `ProtectionRequest` and `ProtectionRow` types.
- `tests/support/http.ts`: provides `api()` and `authenticateAsRole`.
- `tests/support/credentials.ts`: provides `credentialHolding` (mints an API key) and `credentialOf` (resolves a key to its caller).
- `tests/support/setup-test-db.ts`: `setupTestDb()` prepares the real database.
- `tests/support/contract.ts`: imported for its side effects.
- `src/modules/users/tests/factories.ts`: exports `userRepository`, used to look up the minter and to confirm the admin is still active.
- `src/modules/users/repository.ts` and `src/modules/notes/tests/integration/sitemap.test.ts` are graph neighbors, but this file shows no direct interaction with them.

## Notes
- Several imports use path aliases (`@tests/...`, `@modules/...`, `@kernel/...`).
- The capitals variants exist because ids are compared case-insensitively. The tests assert that the uppercase id still reaches the same account.
- The capitals variant skips role managers, because they pass in both spellings and so would show nothing.
- A key carries its minter's id. The tests check that the key is never treated as the minter, whatever permissions it holds.
- The documented reference is `docs/modules/access.md#protecting-people`.
