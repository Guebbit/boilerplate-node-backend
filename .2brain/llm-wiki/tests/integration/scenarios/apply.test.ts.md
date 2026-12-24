---
source: tests/integration/scenarios/apply.test.ts
source_sha256: 34c972a87db7e2e7b4b4b1563e244191b55f4752e52debee8712be98630ecc42
context_sha256: 2614db1a01ee67701cda9e871ddd3bb5f7680bc0bcf289d3be9bfcaee2d84c48
generated_at: 2026-12-24T23:37:35.361155+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/integration/scenarios/apply.test.ts

## Purpose
Integration tests for the gates and options of `scenarios/apply.ts`. The tests cover the refusal outside development/test, the skip when the database already holds data, `--reset`, the seed-marker states, and `--describe-to`. Each case runs the script as a real child process (the same entry point as `npm run scenario:apply`) against its own fresh database on the shared test Mongo server.

## Key elements
- `TSX_BIN`: path to the `tsx` binary under the repo's installed dependencies, used to run `scenarios/apply.ts`.
- `APPLY_TIMEOUT_MS` (30s): per-case timeout. Multi-run cases use a multiple of it.
- `SEEDED_NOTE_COUNT` (4): the number of notes the `furnished` scenario seeds. Tests assert this count.
- `runApply(args, dbUri, nodeEnv = 'test', extraEnv = {})`: spawns the script with `execFile`, with `cwd` set to the repo root and `NODE_ENV`/`NODE_DB_URI` overridden. It resolves to an `ApplyResult` (`status`, `stdout`, `stderr`). It ignores the `execFile` callback error and reads the status from the `close` event, so non-zero exits are assertable.
- `freshDbUri()`: builds a unique `apply-<uuid8>` database URI from `NODE_TEST_MONGO_URI` by setting `URL.pathname`.
- Test cases:
  - **Production/empty `NODE_ENV`:** exit 1 with "not development or test", and no collections are created.
  - **Seed and `--reset`:** seeds an empty database, then `--reset` prints "Database emptied" and reseeds to the same note count rather than doubling it.
  - **Stray document:** a database with one stray `notes` document is skipped. The script exits 0, logs "already holds data", and leaves the document untouched.
  - **`done` marker:** a `seed_marker` with state `done` is left after a seed. It still causes a skip after all other collections are emptied.
  - **`leases` only:** a database holding only cron `leases` rows is still seeded.
  - **`running` marker:** a `running` marker causes a rebuild from scratch. The output contains "died before it finished", the stray row is removed, and the marker returns to `done`.
  - **`--describe-to`:** writes JSON into a not-yet-existing directory. It contains `scenario: 'furnished'`, `accounts: {}` and the `adminKey` passed via `NODE_ADMIN_KEY`.

## Relationships
- `@tests/paths` (`tests/support/paths.ts`): provides `REPO_ROOT`, used for the `tsx` binary path and the child's `cwd`.
- `@tests/database` (`tests/support/database.ts`): provides `JEST_DRIVER_OPTIONS`, passed to the connections that inspect or prepare each test database.

## Notes
- The script must be spawned asynchronously. `spawnSync` blocks jest's event loop, so jest stops draining the shared `mongod` stdout. `mongod` then stalls, and the child hangs.
- The script is not imported because it seeds on import against whatever `process.argv` and `process.env` are at that moment. A real process lets each case control them.
- `freshDbUri` must use `URL`, not string concatenation. The shared server is a replica set, so its URI has a `?replicaSet=` query string, and appending a database name to the end would fold it into that query value.
- The seed marker is a document with `_id: 'seed'` in the `seed_marker` collection, cast `as never` in the tests.
