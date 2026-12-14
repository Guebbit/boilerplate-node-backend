---
source: tests/integration/scenarios/apply.test.ts
source_sha256: acd4c2d8434185fdb4c696e6c3f760590cda57429b83422c579e579f8b4f02bd
context_sha256: 2614db1a01ee67701cda9e871ddd3bb5f7680bc0bcf289d3be9bfcaee2d84c48
generated_at: 2026-12-14T08:41:30.894041+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/integration/scenarios/apply.test.ts

## Purpose
Integration tests for the `scenarios/apply.ts` CLI (the entry point behind `npm run scenario:apply`). It covers the script's own gates: refusal outside development/test, skipping non-empty databases, recovery from an interrupted seed, `--reset`, and `--describe-to`. Each case runs the script as a real child process against a fresh database on the shared test Mongo server.

## Key elements
- `TSX_BIN`: path to the `tsx` binary under the repo's `node_modules`, used to run `scenarios/apply.ts`.
- `APPLY_TIMEOUT_MS` (30s): per-case timeout. Multi-seed cases use multiples of it.
- `SEEDED_NOTE_COUNT` (4): the number of notes the `furnished` scenario seeds. Tests assert on this count.
- `runApply(args, dbUri, nodeEnv = 'test', extraEnv = {})`: spawns the script with `execFile` (async). It sets `NODE_ENV`, `NODE_DB_URI` and any extra env. It resolves `{ status, stdout, stderr }` on `close` and ignores the exec callback's error, because a non-zero exit is an expected outcome.
- `ApplyResult`: the shape `runApply` resolves to. `status` is `null` if the process was killed by a signal.
- `freshDbUri()`: takes `NODE_TEST_MONGO_URI` and sets a unique `apply-<uuid8>` database name through `URL.pathname`.
- Test cases in `describe('scenarios/apply.ts')`:
  - Refuses `NODE_ENV` of `production`, `staging` or empty. It exits 1 with "not development or test" and creates no collections.
  - Seeds an empty database, then `--reset` ("Database emptied") reseeds to the same note count rather than doubling it.
  - Skips a database holding a stray `notes` document ("already holds data"), exits 0, and leaves the document untouched.
  - Writes a `done` state to the `seed_marker` collection after a seed. A later run still skips ("already holds data") even after all other collections are emptied.
  - Seeds a database that holds only a cron `leases` row.
  - Treats a `running` marker as a seed that died: it rebuilds from scratch, removes the stray row, logs "died before it finished", and ends with `done`.
  - `--describe-to=<path>` creates missing parent directories and writes JSON containing `scenario`, `accounts` and `adminKey`. The key comes from `NODE_ADMIN_KEY`.

## Relationships
- `tests/support/paths.ts`: supplies `REPO_ROOT`, used as the child's `cwd` and to locate the `tsx` binary.
- `tests/support/database.ts`: supplies `JEST_DRIVER_OPTIONS`, passed to the test's own database connections, which inspect and seed the per-test database.
- Uses the shared Mongo server from `NODE_TEST_MONGO_URI`. No extra server is started.

## Notes
- The child must be spawned asynchronously. `spawnSync` blocks jest's event loop, which drains the shared `mongod`'s stdout. A seed's index builds can fill that pipe, so `mongod` stalls and the child hangs.
- The script is run as a real process rather than imported because importing it seeds on import against whatever `process.argv` and `process.env` are set, and a shared jest worker can't control those per case.
- `freshDbUri` uses `URL` on purpose. The shared server is a replica set, and its URI has a `?replicaSet=` query string, so appending a db name as text would end up in the query value instead of naming a database.
- The seed-marker document uses `_id: 'seed'`, with `state` set to `running` or `done`.
