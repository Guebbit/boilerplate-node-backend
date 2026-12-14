---
source: tests/integration/persistence/find-all-cap.test.ts
source_sha256: 171963c1a8891f3a49cb881d642aa0b8c319673a2f58bd3ce4d2dbc53f3adc2e
context_sha256: 5f9446feb706710f0cac331be2cac5c1276721901b63944e6356be8e291a79cb
generated_at: 2026-12-14T08:40:13.481399+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/integration/persistence/find-all-cap.test.ts

## Purpose
Integration test verifying that `findAll` called without a `limit` returns at most 1000 rows, as a backstop against unbounded collection scans. It also checks that an explicit `limit` overrides the cap and that `findByIds` is not subject to it. It uses a scratch Mongoose model, so the behavior under test belongs to the repository factory rather than any one module. The header references `docs/understand/defences/denial-of-service.md#volume`.

## Key elements
- `Probe` – minimal Mongoose `Document` with one numeric field `n`.
- `probeModel` – throwaway model `FindAllCapProbe`.
- `probes` – repository built with `createRepository<Probe, Wire<Probe>>`, using an identity `transform` and empty `searchable`.
- `describe('findAll without a limit')`:
  - Inserts 1001 rows (one past the ceiling) and expects `findAll()` to return exactly 1000.
  - Expects `findAll({}, { limit: 1001 })` to return all 1001.
- `describe('findByIds')`:
  - Expects all 1001 ids to be returned, past the `findAll` default cap.
  - Expects a malformed id (`'not-an-id'`) to reject rather than throw out of the call.

## Relationships
- `src/infrastructure/persistence/create-repository.ts` – supplies `createRepository` and the `Wire` type. The tests exercise its `findAll` and `findByIds` methods.
- `tests/support/setup-test-db.ts` – `setupTestDb()` is called at module top level to provide the test database. It is imported via the `@tests/setup-test-db` alias.

## Notes
- Each test inserts its own 1001 rows and relies on `setupTestDb` to give a clean state between tests. The cleanup itself is not visible in this file.
- Paging is meant to go through `search`, which this file does not test.
