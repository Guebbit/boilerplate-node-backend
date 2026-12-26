---
source: tests/integration/scenarios/apply.test.ts
source_sha256: 3997de943492c472bd6d0f12e2141d4b06c6bc3becd55b27ff69d70b5e7c8868
context_sha256: 284eaaa1f4b0d9a1935c652491548b6aa51be44af64cbd2f83b0e76da8ec4157
generated_at: 2026-12-25T00:49:08.494913+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/integration/scenarios/apply.test.ts

## Purpose
Integration suite for the gates of `scenarios/apply.ts`: the refusal outside development/test, the skip on a non-empty database, `--reset`, the seed marker, and `--describe-to`. Each case runs the script as a real child process (via `tsx`), so the real CLI entry point (`npm run scenario:apply`) is exercised. Each case also gets its own `process.argv` and `process.env`.

## Key elements
- `TSX_BIN`: path to the `tsx` binary under the repo's `node_modules`, resolved from `REPO_ROOT`.
- `APPLY_TIMEOUT_MS`: 30s per-case timeout. Multi-seed cases use a multiple of it.
- `NAMED_ACCOUNT_COUNT`: `Object.keys(seedCredentials).length`. This is the user count a `blank` seed should produce.
- `runApply(args, dbUri, nodeEnv = 'test', extraEnv)`: runs `scenarios/apply.ts` with `execFile` and sets `NODE_ENV` and `NODE_DB_URI`. It resolves `{ status, stdout, stderr }` on `close`. It ignores the `execFile` callback error, because a non-zero exit is a case under test.
- `ApplyResult`: the shape `runApply` resolves to. `status` is `null` if a signal killed the process.
- `freshDbUri()`: builds a new `apply-<uuid8>` database URI from `NODE_TEST_MONGO_URI`. It sets `URL.pathname` so the replica-set query string stays intact.
- The `describe('scenarios/apply.ts')` cases cover:
  - Refusal with `NODE_ENV` set to `production` or empty. It exits 1, prints "not development or test", and leaves no collections.
  - Seeding an empty database, then `--reset` ("Database emptied"). The user count stays at `NAMED_ACCOUNT_COUNT`.
  - A database with one stray `users` document is skipped ("already holds data"). Exit is 0 and the document is untouched.
  - After a seed, `seed_marker` `_id: 'seed'` has `state: 'done'`. A later run skips even when all other collections have been emptied.
  - A database holding only `leases` rows is still seeded.
  - A marker with `state: 'running'` triggers a rebuild ("died before it finished"). The stray row is removed and the marker returns to `done`.
  - `--describe-to=<path>` creates missing parent directories. The JSON has `scenario: 'blank'` and `accounts` keys matching `seedCredentials`.

## Relationships
- `scenarios/accounts.ts`: supplies `seedCredentials`, used for the expected user count and the expected `accounts` keys in the describe output.
- `tests/support/paths.ts`: supplies `REPO_ROOT`, used as the child's `cwd` and to locate the `tsx` binary.
- `tests/support/database.ts`: supplies `JEST_DRIVER_OPTIONS`, used when opening connections to inspect or prepare each test database.

## Notes
- The child is spawned asynchronously on purpose. `spawnSync` would block jest's event loop, and jest drains the shared `mongod`'s stdout. A seed fills that pipe quickly, so `mongod` stalls and the child hangs.
- The script is not imported because `scenarios/apply.ts` seeds on import, using whatever `process.argv` and `process.env` are set at that moment. A shared jest worker can't control those per case.
- The shared Mongo server is reached through `NODE_TEST_MONGO_URI`. No extra server is started.
- Appending a db name to a replica-set URI as a string would fold it into the `?replicaSet=` value. That is why `freshDbUri` uses `URL`.
- An empty `NODE_ENV` stands for "unset" in the refusal case.
- In the `done` marker test, every collection except `seed_marker` is emptied. This stops leftovers (roles, locales) from making the skip a plain "not empty", which would leave the `done` check unproven.
