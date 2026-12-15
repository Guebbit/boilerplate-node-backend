---
source: tests/integration/persistence/find-all-cap.test.ts
source_sha256: 171963c1a8891f3a49cb881d642aa0b8c319673a2f58bd3ce4d2dbc53f3adc2e
context_sha256: 5f9446feb706710f0cac331be2cac5c1276721901b63944e6356be8e291a79cb
generated_at: 2026-12-14T13:13:52.159067+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/integration/persistence/find-all-cap.test.ts

## Purpose
Integration test that pins the default 1000-row ceiling on `findAll` when no `limit` is given. This is the backstop against an unbounded collection scan, and it applies to callers that forgot to page. The test uses a scratch Mongoose model, so it checks the repository factory's behavior rather than any one module's. It also covers `findByIds`, which must not be subject to that cap.

## Key elements
- `Probe` — minimal Mongoose `Document` with a single numeric field `n`.
- `probeModel` — throwaway model registered as `FindAllCapProbe`.
- `probes` — repository built with `createRepository<Probe, Wire<Probe>>`. It uses an identity `transform` and an empty `searchable` config.
- `describe('findAll without a limit')`:
  - Inserts 1001 rows (one past the ceiling, to catch an off-by-one) and expects `findAll()` to return exactly 1000.
  - Inserts 1001 rows and expects `findAll({}, { limit: 1001 })` to return all 1001, so an explicit limit overrides the ceiling.
- `describe('findByIds')`:
  - Inserts 1001 rows and expects `findByIds` with all their ids to return 1001, so no id is silently dropped past the default cap.
  - Expects `findByIds(['not-an-id'])` to reject, rather than throw out of the call.

## Relationships
- `src/infrastructure/persistence/create-repository.ts` — the unit under test. The file imports `createRepository` and the `Wire` type from it and exercises `findAll` and `findByIds`.
- `tests/support/setup-test-db.ts` — `setupTestDb()` is called at module top level to provide the test database. It is imported through the `@tests/setup-test-db` alias.

## Notes
- The header references `docs/understand/defences/denial-of-service.md#volume` as the rationale for the cap.
- Paging is meant to go through `search`. The default cap is only a safety net.
- Each test inserts its own 1001 rows. The file relies on `setupTestDb` to give each test a clean state, though that behavior is not visible here.
- The `@tests/...` and `@infrastructure/...` imports depend on path aliases.
