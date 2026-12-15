---
source: tests/integration/scenarios/apply.test.ts
source_sha256: b052e2fc8a21e17e02498daae4d67ef7694c1f1aff6bfa4cc28da40f72407c54
context_sha256: 284eaaa1f4b0d9a1935c652491548b6aa51be44af64cbd2f83b0e76da8ec4157
generated_at: 2026-12-14T13:15:17.215427+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/integration/scenarios/apply.test.ts

## Purpose
Integration suite for the gates and flags of `scenarios/apply.ts`: the refusal outside development/test, the non-empty-database skip, the seed-marker (`done`/`running`) handling, `--reset`, and `--describe-to`. Each case runs the script as a real child process, because importing it seeds on import and a shared jest worker can't control `process.argv`/`process.env` per case. This also exercises the same entry point as `npm run scenario:apply`.

## Key elements
- `runApply(args, dbUri, nodeEnv = 'test', extraEnv = {})`: runs the `tsx` binary (under the repo's `node_modules`) on `scenarios/apply.ts ...args` asynchronously with `execFile`, setting `NODE_ENV` and `NODE_DB_URI`. It resolves `{ status, stdout, stderr }` on `close` and ignores the `execFile` callback error, since non-zero exits are expected cases.
- `ApplyResult`: the shape of that result. `status` is `null` if a signal killed the process.
- `freshDbUri()`: builds a new `apply-<uuid8>` database URI from `NODE_TEST_MONGO_URI`. It sets `URL.pathname` rather than concatenating strings, so the replica-set query string stays intact.
- `TSX_BIN`, `APPLY_TIMEOUT_MS` (30s), `NAMED_ACCOUNT_COUNT` (`Object.keys(seedCredentials).length`): constants.
- Test cases:
  - Refuses `NODE_ENV` of `production`, `staging` or empty. It exits 1, prints "not development or test", and leaves no collections behind.
  - Seeds an empty DB, then reseeds after `--reset` ("Database emptied"). The user count stays at `NAMED_ACCOUNT_COUNT`.
  - Skips a DB with one stray `users` document, exits 0, logs "already holds data" and leaves the document untouched.
  - Leaves `seed_marker` `{_id:'seed', state:'done'}` after a seed, and skips on it even after all other collections are emptied.
  - Seeds a DB that holds only a `leases` row.
  - Rebuilds from scratch when the marker is `running`. It logs "died before it finished", removes the stray row and restores `done`.
  - `--describe-to=<path>` creates missing directories and writes JSON with `scenario: 'blank'` and `accounts` keys that match `seedCredentials`.

## Relationships
- `scenarios/accounts.ts`: `seedCredentials` supplies the expected user count and the account keys checked in the describe output.
- `tests/support/paths.ts`: `REPO_ROOT` is used for the tsx path and the child's `cwd`.
- `tests/support/database.ts`: `JEST_DRIVER_OPTIONS` is used when the tests open their own mongoose connections to inspect or prepare each database.
- The shared Mongo server from `NODE_TEST_MONGO_URI` hosts each test's database.

## Notes
- The child must be async. `spawnSync` blocks jest's event loop, so jest stops draining the shared `mongod`'s stdout. A seed fills that pipe, `mongod` stalls, and the child hangs.
- Each test uses its own fresh database, so cases don't interfere.
- Timeouts scale with the number of seed runs in a case (`APPLY_TIMEOUT_MS` × 1–3).
- The seed marker lives in the `seed_marker` collection under `_id: 'seed'`. The "done" test deletes every other collection so that only the marker explains the skip.
- See `docs/reference/tests.md#the-suites`.
