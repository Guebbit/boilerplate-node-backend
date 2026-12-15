---
source: src/modules/account/tests/contract/account-view.contract.test.ts
source_sha256: 685197b702eb5992eb9f3eaa0f288348e73d6a79eb572b73b045733d7a01c9c1
context_sha256: 212d73a17d0a28283948777ece66878a8d1598fa6e8d7f6c308e2f1228ac0811
generated_at: 2026-12-14T11:26:35.974385+00:00
model: claude-code:claude-sonnet-5-5
---

# src/modules/account/tests/contract/account-view.contract.test.ts

## Purpose
Contract tests for `GET /account`. They check that the abilities the endpoint returns are the same rules the server enforces. A client that rebuilds its ability from the response must get the same answers as the server. The tests do this by packing rules on the server, unpacking them in the test, and querying both sides. They don't check the response shape alone.

## Key elements
- `abilityFrom(body, scope)`: rebuilds one scope's (`tenant` or `platform`) `MongoAbility` from the wire payload with `unpackRules` and `createMongoAbility`. It mimics a browser, which builds one ability per scope.
- `describe('GET /account abilities')`: end-to-end cases against `/account`:
  - An `editor` can read their own notes and not another user's.
  - An `admin` (tenant owner) can delete notes in the tenant.
  - Tenant and platform rule lists stay separate. The admin can read `ObservabilitySnapshot` via the platform ability but not via the tenant ability.
  - A caller with no platform membership gets `platform: []`, not an absent field.
  - `abilities.version` equals `permissionModelVersion(PERMISSION_RULES.map(e => e.id))`.
  - An admin's `grantableRoles` includes `manager`, `moderator` and `admin`, and excludes `operator` and `customer`.
  - The old `subjects` list is no longer present.
  - `activity.lastActiveAt` is a string, and `idleTimeoutSeconds` is absent for a customer.
  - ETag and `If-Match` behavior on `PATCH /account`:
    - A tag from an earlier read is still accepted after later reads. Only the "edit part" of the tag is compared, so `lastActiveAt` changes don't invalidate it.
    - A tag read before a role change is refused with 412, because the role change moves the edit part. The test assigns the role through `POST /users/:id/assign-role`.
- `describe('GET /account with a module’s part')`: a module's `accountView` part that rejects makes the whole response a 500 with no `abilities`. It does not answer without that part.

## Relationships
- `@tests/http` (`tests/support/http.ts`): provides `api`, `authenticateAs` and `authenticateAsRole`, which are used to make authenticated requests.
- `@tests/contract` (`tests/support/contract.ts`): imported for its side effects only.
- `@tests/setup-test-db` (`tests/support/setup-test-db.ts`): `setupTestDb()` is called at module load to prepare the test database.
- `@kernel/permissions` (`src/kernel/permissions.ts`): provides `PERMISSION_RULES` and `permissionModelVersion`, which the test uses to compute the expected version.
- `session/account-view` (`src/modules/account/session/account-view.ts`): `setAccountViews` installs module parts. It is reset to `[]` after each test in the module-part suite.
- `@infrastructure/adapters/logger` (`src/infrastructure/adapters/logger.ts`): the logger's error method is spied on and silenced in the failing-part test.
- `tests/support/api.ts` is listed as a neighbor, but this file does not import it directly.

## Notes
- The failing-part test signs in before calling `setAccountViews`, because the sign-in response also carries the account view.
- The `afterEach` in the module-part suite resets the parts and calls `jest.restoreAllMocks()`.
- Only the failing-part case is tested for module parts. The test comment says a build with no module that adds a member has nothing to merge.
- The ETag format is asserted to match `/^"\d+\.[\w-]+"$/`.
