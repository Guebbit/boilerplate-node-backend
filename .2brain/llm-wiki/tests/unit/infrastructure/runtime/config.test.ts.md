---
source: tests/unit/infrastructure/runtime/config.test.ts
source_sha256: dbd33f9de9529bf9924a0d07a848547c3529e4c6160b0c303d56aba94e253267
context_sha256: 4160c187c023a2688fe7ce5716a95630f58bfcc604a1f5d352f4b77e7253ba77
generated_at: 2026-12-14T13:57:10.070796+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/runtime/config.test.ts

## Purpose
Unit tests for the runtime configuration module. They pin down the module's central rule: an environment is "relaxed" only for exactly `development` or `test`. They also check the defaults and validation of the server, database and logging config slices. The point is to catch the silent failure where an unset or misspelt `NODE_ENV` leaves every safety switch off.

## Key elements
- **`withoutEnvironmentInThisFile([...])`**: clears `NODE_ENV`, `NODE_PORT`, `NODE_HOST`, `NODE_DB_URI`, `NODE_MONGODB_PORT`, `NODE_LOG_LEVEL` and `NODE_LOG_PERSONAL_FIELDS` so each test starts from an unset environment.
- **`isRelaxedEnvironment`** tests:
  - `development` and `test` are relaxed.
  - `production`, `staging`, `Production`, `dev`, `' development'`, `'test '` and an unset `NODE_ENV` are all strict.
- **`isTestEnvironment` / `nodeEnvironment`** tests: a test environment only for exactly `test`. `nodeEnvironment()` returns the raw value.
- **`serverConfig`** tests:
  - `NODE_PORT` defaults to `3000`, and an override like `'8081'` is read as a number.
  - `0`, `70000`, `abc` and `3000x` throw an error mentioning `NODE_PORT`.
  - `NODE_HOST` is left unset by default (asserted with `toBeUndefined`), which binds every interface.
- **`databaseConfig`** tests:
  - Defaults are host `127.0.0.1`, port `27017` and name `boilerplate-node-backend`.
  - A blank `NODE_DB_URI` is read as unset. This is how `npm run host` reaches a container.
  - A non-numeric `NODE_MONGODB_PORT` throws an error mentioning that variable.
- **`loggingConfig`** tests:
  - `NODE_LOG_PERSONAL_FIELDS` defaults to `'hash'`, and an unknown mode such as `sha256` throws.
  - `NODE_LOG_LEVEL` is case-insensitive (`DEBUG` becomes `debug`), and an unknown level such as `loud` throws.

## Relationships
- Tests `src/infrastructure/runtime/config.ts`, importing `databaseConfig`, `isRelaxedEnvironment`, `isTestEnvironment`, `loggingConfig`, `nodeEnvironment` and `serverConfig` via the `@infrastructure/runtime/config` alias.
- Uses the test helpers `withoutEnvironmentInThisFile` and `setEnvironment` from `@tests/environment`, which the neighbor `tests/support/environment.ts` presumably provides. The alias is not shown in this file.

## Notes
- Config is read lazily. Each slice is a function call, and tests change the environment between calls.
- Tests use `setEnvironment` to set values and rely on the per-file clearing to reset them. The file does not restore state itself.
- Validation errors are asserted only by variable name (`/NODE_PORT/` and so on), not by full message.
