---
source: tests/contract/etag-on-every-answer-core.test.ts
source_sha256: 3f113de9fbbaf1ae9a860e7c901290287887873658bbe416c021cbbde20adbaf
context_sha256: 76a0e490eef47cf9e36e0738e28c7880f93d607e5c49b52f1baa9635f397cd37
generated_at: 2026-12-14T08:24:11.821034+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/contract/etag-on-every-answer-core.test.ts

## Purpose
Contract test proving that a create, restore, or action on a note answers the resource's real ETag and names the resource in `Content-Location` (RFC 9110 §8.8.3, §15.3.2, §6.4.2 rule 7). The next edit therefore needs no prior read. Notes are the one resource available in the "empty tier". The shared census of doors and writes lives in `@tests/etag-answers`.

## Key elements
- `CORE_DOORS` — `Door[]` of four note-writing endpoints: `POST /notes` (create), `/publish`, `/archive`, `/unarchive`. Each `run()` authenticates as `admin`, drives the needed prior steps, and returns `{ answer, resource, bearer, edit }`. `resource` comes from the create's `Content-Location`.
- `CORE_DOOR_OPERATIONS` — maps each door name to its OpenAPI operationId (`createNote`, `publishNote`, `archiveNote`, `unarchiveNote`). The contract walk holds the spec to it.
- Test: "answers the real tag" — status < 300, `Content-Location` equals the resource, and the returned `ETag` works as `If-Match` on a `PATCH` of that resource (expects 200). Express's byte-hash tag would give 412.
- Test: "answer is what a GET returns" — the GET on the `Content-Location` right after returns the same `ETag` (RFC 9110 §8.7).
- Test: "the contract" — uses `taggedWrites()` to check that:
  - versioned resources are found;
  - every `POST` write has a door;
  - `CORE_DOOR_OPERATIONS` names only existing doors;
  - each write declares `etag`, plus `content-location` unless it is a `PATCH`.
- Test: "no resource of its own" — `POST /notes/search` returns 200 with neither `ETag` nor `Content-Location`.
- Test: "idempotent replay" — two creates with the same `Idempotency-Key` give a second response with `Idempotent-Replayed: true` and the same `ETag` and `Content-Location`.

## Relationships
- `tests/support/contract.ts` — imported as `@tests/contract` for side effects only.
- `tests/support/setup-test-db.ts` — `setupTestDb()` is called at module level to prepare the test DB.
- `tests/support/http.ts` — `api()` builds requests and `authenticateAs('admin')` supplies the bearer.
- `tests/support/etag-answers.ts` — supplies the per-resource edit bodies (`EDITS`), `post`, `taggedWrites()` and the `Door` type.

## Notes
- The "versioned resources" and "POST writes > 2" assertions guard against walks that match nothing and so pass vacuously.
- Adding a new `POST` write to a versioned resource fails "has a door for every POST it holds" until a door and a `CORE_DOOR_OPERATIONS` entry are added.
- A comment says an edit's own answer is held by a separate test, `tests/contract/write-methods.test.ts`, so only `POST` writes are checked here.
- `post(...)` is used both awaited and chained (`.expect(200)`, `.send({})`), so it returns a supertest-style request.
