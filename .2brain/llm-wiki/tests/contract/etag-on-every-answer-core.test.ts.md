---
source: tests/contract/etag-on-every-answer-core.test.ts
source_sha256: ea95fa28cd8093d9967eb3e301dfc786b085627196d154b0f61db4ab20ea90b7
context_sha256: 5754e469409315526b5b45fd5895e9f405ae6eed9e95b8d7b91ef25125ecf987
generated_at: 2026-12-14T12:49:45.959790+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/contract/etag-on-every-answer-core.test.ts

## Purpose
A contract test showing that a create, restore or action on a core resource answers with the resource's real ETag and names the resource in `Content-Location` (RFC 9110 §8.8.3, §15.3.2, §6.4.2 rule 7). The next edit therefore needs no prior read. The core resources are users, notes, webhook subscriptions, languages (locales) and the caller's own account. The shared census of doors lives in `@tests/etag-answers`.

## Key elements
- `CORE_DOORS`: a list of `Door` objects, one per write endpoint. Each door's `run()` performs the write and returns `{ answer, resource, bearer, edit }`. It covers:
  - Users: create, assign-role, revoke-role, deactivate, activate and restore.
  - Notes: create, publish, archive and unarchive.
  - Webhook subscriptions: create, secret rotation, enable and disable.
  - Locales: create, activate and deactivate.
  - The account: `POST /account/email-change`.
- `targetOf()`: creates a fresh user (`target@example.com`) for the admin to act on.
- `userDoor(name, path, body?)`: builds a door where an admin posts to a fresh user.
- `userAfter(name, setup, path)`: builds a door that first deactivates or deletes the user (`activate` and `restore`).
- `languageDoor(name, move)`: registers locale `pt`, and for `activate` deactivates it first.
- `CORE_DOOR_OPERATIONS`: maps each door name to its OpenAPI operation id (e.g. `createUser`, `requestEmailChange`). The file's own comment says the contract walk holds the spec to these.
- `NOT_REPEATED_BY_A_GET`: a set of doors excluded from the "same as a GET" check. These are the subscription create and rotation, which carry a one-time secret, and the account email-change, whose read changes its own digest on every call (`lastActiveAt`).
- Test suites:
  - The first `describe` asserts a status below 300 and that `Content-Location` equals the resource. It then PATCHes the resource with `If-Match` set to the answer's `etag` and the door's `edit` body, and expects 200. Express's byte-hash tag would produce a 412.
  - The second `describe` compares the answer with a GET on its `Content-Location` made right after (RFC 9110 §8.7). It runs over the doors not in `NOT_REPEATED_BY_A_GET`, on the reasoning that equal tags mean equal bodies. The visible content cuts off partway through this suite.

## Relationships
- `@tests/contract` (`tests/support/contract.ts`): imported for its side effects.
- `@tests/setup-test-db` (`tests/support/setup-test-db.ts`): `setupTestDb()` prepares the test database.
- `@tests/http` (`tests/support/http.ts`, and likely `api.ts`): provides `api`, `authenticateAs` and `authenticateAsRole`.
- `@tests/etag-answers` (`tests/support/etag-answers.ts`): provides the shared `EDITS` bodies, the `post` helper, `taggedWrites` and the `Door` type.
- `@modules/users/tests/factories`: `createUser` seeds the target user. `PLAIN_PASSWORD` is imported too.
- `src/modules/users/controllers/post-user-role.ts` is a graph neighbor. It is the likely handler behind the `assign-role` and `revoke-role` doors, but the visible content does not reference it directly.

## Notes
- Doors authenticate as `admin` via `authenticateAs`, except webhook doors, which use `authenticateAsRole('manager')`.
- Several doors build their own preconditions through earlier calls, with `.expect(200)` guards on the setup steps.
- A new core door needs entries in both `CORE_DOORS` and `CORE_DOOR_OPERATIONS`.
