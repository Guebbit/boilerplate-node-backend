---
source: tests/cross-cutting/account-protection.test.ts
source_sha256: 04ba9b7addb4df4401aedd4e47f6a6ada0d7266569566fa6cc975c3e5b16e160
context_sha256: cbc348f294878f2a760c6b1137000fcb7117d91baeb45909f7d56284e8f38c47
generated_at: 2026-12-25T00:42:37.858263+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/cross-cutting/account-protection.test.ts

## Purpose
End-to-end test, run through the real app and a real database, of the rule that protects staff accounts. A holder of a users key (e.g. `update:User`, `ban:User`) may change a plain customer's account. They may change an account that holds a staff role only if they also hold `assign:Role`. Among the preset roles that is the administrator alone, and no API key can hold it. The file runs every protection row against every role that holds the row's key and every kind of target account.

## Key elements
- `TENANT_ROLES`: `PRESET_ROLES` filtered to tenant-scoped, assignable roles, meaning the roles a person can log in as.
- `holdersOf(key)`: the role names that hold a given permission key.
- `managesRoles(role)`: true if the role holds `assign:Role`.
- `outcomeOf(response)`: reduces a response to `ROLE_MANAGEMENT_REQUIRED`, `refused:<code>` (401/403) or `passed`.
- `send(bearer, request)`: issues a prepared request with an `Authorization` header and a random `Idempotency-Key`.
- `inCapitalsOf(request, owner)`: rewrites the account id in the URL to uppercase. It asserts the id actually changes.
- `runRow(row, callerRole, inCapitals)`: authenticates as the role. It creates five targets: customer, staff (`support`), admin, platform-only (`operator`) and self. It then checks the per-kind outcomes: customers pass, and the other four pass only if the caller manages roles.
- `describe('the protection of staff accounts, row by row')`: for each `PROTECTION_ROWS` entry it checks four things:
  - at least one role holds the key;
  - each holder gets the expected outcomes;
  - non-role-managing holders get the same outcomes when the id is typed in capitals;
  - a `customer` caller is refused with `refused:FORBIDDEN`, so the key refuses it and not the protection.
- `describe('an API key holds exactly the keys it was minted with')`:
  - A key with `update:User` reaches a customer but not an admin.
  - A key is refused its own minter, with the id in normal and capital spelling, on rows whose key is in `KEY_MINTABLE` (`update:User`, `ban:User`).
  - A `ban:User` key cannot deactivate an admin whose id is typed in capitals, and the admin stays `active`.
  - Minting a key with `update:User` plus `assign:Role` fails with `mint failed in test setup`.
- `patchAsKey`, `KEY_MINTABLE`: helpers for the API-key cases. `delete:User` is session-only, so it is not mintable.

## Relationships
- `@kernel/permissions` (`src/kernel/permissions.ts`): supplies `PRESET_ROLES`, from which callers and the `assign:Role` holders are derived.
- `tests/support/account-protection-rows.ts`: supplies `PROTECTION_ROWS`, `createOwner` and the `Owner`, `ProtectionRequest` and `ProtectionRow` types. Each row has a key, a route and a `prepare(owner)` request builder.
- `tests/support/http.ts` and `tests/support/api.ts`: supply `api()` for requests and `authenticateAsRole` for session callers.
- `tests/support/credentials.ts`: `credentialHolding` mints an API key with given keys, and `ownerOfCredential` finds its minter.
- `src/modules/users/tests/factories.ts`: exposes `userRepository`, used to look up the minter and to check the admin is still active.
- `tests/support/setup-test-db.ts`: `setupTestDb()` provides the real database.
- `tests/support/contract.ts`: imported for its side effects only (`@tests/contract`).

## Notes
- Role managers pass in both id spellings, so the capitals test runs only for holders that don't manage roles.
- The "own minter" key tests use `role: 'admin'` for the minter. Keys are refused role protection on the account that created them, whatever they hold.
- The file's docblock points to `docs/modules/access.md#protecting-people`.
