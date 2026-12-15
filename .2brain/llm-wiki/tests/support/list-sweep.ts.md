---
source: tests/support/list-sweep.ts
source_sha256: 04bf86f907f9766e2ba0db65ea76878bdc63d8c1a3744a6998270fed656ed649
context_sha256: 26333c7a0cfaccf2d2fe49519631c5f3148f4d64f1cd6936b0ed200e38dcd074
generated_at: 2026-12-14T13:27:54.533864+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/support/list-sweep.ts

## Purpose
Shared machinery for the ownership sweeps over lists and "act on all of mine" writes. It reads customer A's list while customer B's rows sit in the same collection, then reports any sign that B's data leaks into A's answer. Each case returns a list of problem strings, and an empty list means the case holds.

## Key elements
- `Account`: a logged-in customer, with the stored `user` (`UserDocument`) and the `bearer` Authorization header value.
- `Params`: query values for a GET, or body values for a POST.
- `ListCase`: describes one list route.
  - `key` is the `OWNED_LIST` key the case covers.
  - `seed` creates one row for an owner and returns its marker.
  - `read` fetches the list as a given bearer.
  - Optional fields:
    - `rows` extracts the rows from a body. The default is `body.items`.
    - `paged` marks a list that takes `page` and `pageSize` and answers `meta`.
    - `count` marks an answer that is a count, not a list. It is compared whole before and after.
    - `movesWithOwnRows` requires that A's own rows change a count answer.
    - `filters` supplies extra reads that use values only B has, such as B's email or order number.
- `world(key)`: builds a `seed` function from the spec-world seeder. It calls `seedWorld(owner, '', [key])` and returns `seeded[key]`.
- `reader(method, path)`: builds a `read` function for a GET (params go in the query) or a POST (params go in the body).
- `judgeList(one, own, other)`: runs a list case in this order:
  1. Read A's empty list.
  2. Seed two rows for A and read again. A non-200 here returns early.
  3. Seed a row for B and read again.
  4. Check that the status is 200.
  5. For `count` cases, check that the answer is unchanged, and optionally that A's own rows moved it. Then return.
  6. Check that A's markers are present and B's marker is absent.
  7. Check that the row count is unchanged.
  8. For paged lists, check that `meta.totalItems` equals the row count, and that `pageSize: 1` gives `totalPages` equal to the row count with no B marker on the first page.
  9. For each filter, check that the read answers 200 and that B's marker is absent.
- `WriteCase`: describes a write with no id in its path. It has `seed`, `act(bearer)`, and `watch(bearer)`, where `watch` reads what the write must leave alone.
- `judgeWrite(one, own, other)`: seeds a row for A and one for B, snapshots what B reads, and has A perform the write. It then flags three things:
  - a status of 300 or more for A's write
  - B's marker missing from the snapshot
  - any change in B's rows

## Relationships
- `./http` supplies `api()`, the supertest client that `reader` uses.
- `./spec-world` supplies `seedWorld`, which `world` wraps. This keeps one fixture per list.
- `@modules/users` supplies the `UserDocument` type.
- The `Account` shape matches what `authenticateAs` and `authenticateAsRole` return, according to its doc comment. Those helpers are not shown in this file.
- The doc comment says the file serves both ownership sweeps. `tests/contract/ownership-contract.test.ts` is the likely consumer, but its use is not visible here.

## Notes
- Markers are the ids the seeder returns. They are random per run, so they cannot collide with fixtures.
- Matching is done on `JSON.stringify(response.body)`, so a marker appearing anywhere in the body counts as a leak.
- Two guards stop a case from passing for the wrong reason:
  - A non-200 filtered read is reported separately, so a refused filter (such as a 422) does not read as "none of B's".
  - `judgeWrite` requires B's marker to be present in the watched output, so two identical error bodies cannot agree.
- `rowsOf` throws a `TypeError` that names the case key when the answer holds no array.
- `judgeList` returns early with a single problem if A's own read is not 200.
