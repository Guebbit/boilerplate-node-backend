---
source: tests/contract/write-methods.test.ts
source_sha256: 87ea0e0069719a4f0ac4347b93f4fc433db0f68c5451062b045aa241964b599b
context_sha256: b7a6497612e34f9ba69f4cb4fbcddac5f8fe5b65527745b5a9723f5dfd5bdada
generated_at: 2026-12-14T08:25:48.758130+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/contract/write-methods.test.ts

## Purpose
Contract tests, run over real HTTP, for the cross-module "write-method standard" (see `docs/understand/write-methods.md#the-three-verbs-in-one-table`). It holds only rules that apply across modules, such as empty strings never being stored and a create naming its new resource. Rules specific to one module's write belong in that module's own tests. The cases use the `/notes` resource and `GET /config` as the examples.

## Key elements
- `WriteCase`: tuple type of `[method, url, body]` for one table row, where method is `'post' | 'put' | 'patch'`.
- `EMPTY_STRING_CASES`: table of writes with `''` in a `minLength: 1` field (`POST /notes` title, `PATCH /notes/{MISSING_ID}` title). The rest of each body is valid, so the empty string is the only cause of the 422.
- `an empty string is never a stored value`: runs `it.each` over the table as admin, sends an `Idempotency-Key` on every case, and expects 422.
- `the body media type`:
  - A PATCH in `text/plain` gets 415 with `Accept-Patch: application/json, application/merge-patch+json`, and the note is left unchanged (regression for "Bug W8").
  - A PATCH as `application/merge-patch+json` is applied and returns 200.
  - A PUT as `application/merge-patch+json` gets 415.
- `a 201 names the new resource in Location`: `POST /notes` returns 201 with `Location: /notes/{id}`.
- `STALE_TAG` (`"1.stale"`): a well-formed ETag that a fresh row does not match.
- `conditional writes (RFC 9110 §13.1.1)`:
  - A stale `If-Match` on PATCH returns 412 with error code `PRECONDITION_FAILED`.
  - A stale `If-Match` on DELETE returns 412.
  - A GET's `ETag` is accepted as `If-Match` on the next PATCH, which returns 200 with a different `ETag`.
- `a revalidating read answers 304`: `GET /notes` with a matching `If-None-Match` returns an empty-body 304 that keeps the `ETag`.
- `GET /config ...`: expects `Cache-Control: public, max-age=60`, then an empty 304 on a matching `If-None-Match`.

## Relationships
- `tests/support/setup-test-db.ts`: `setupTestDb()` is called at module level to prepare the test database.
- `tests/support/http.ts`: provides `api()`, the HTTP client used for all requests, and `authenticateAs('admin')`, which returns the `bearer` value for the `Authorization` header.
- `tests/support/ids.ts`: provides `MISSING_ID`, an id for a nonexistent note, used in the PATCH 422 case and the PUT 415 case.
- `tests/support/contract.ts`: imported for its side effect (`import '@tests/contract'`). Per the in-file comments, it supplies the shared response check that validates responses against the spec. That check fails a 200 missing a required `ETag`, a 412 the operation did not declare, and a 304 the spec stopped declaring.

## Notes
- Most cases send no `Idempotency-Key`. Only the empty-string table adds one, because a door that requires the key answers 400 before it looks at the body.
- `GET /config` is outside the `cache-policy-declared` check, so its test is the only guard on that route's caching behaviour.
- The 304 test on `GET /notes` relies on the bundler adding the shared `304` response to the `privateNoCache` policy.
