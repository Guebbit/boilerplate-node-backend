---
source: tests/unit/infrastructure/runtime/config.test.ts
source_sha256: dbd33f9de9529bf9924a0d07a848547c3529e4c6160b0c303d56aba94e253267
context_sha256: 4160c187c023a2688fe7ce5716a95630f58bfcc604a1f5d352f4b77e7253ba77
generated_at: 2026-12-14T09:13:13.361153+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/runtime/config.test.ts

## Purpose
Unit tests for the runtime configuration module. They pin down how `NODE_ENV` is classified (relaxed vs. strict) and how the server, database, and logging config slices parse environment variables, apply defaults, and reject invalid values.

## Key elements
- **`withoutEnvironmentInThisFile([...])`** — clears `NODE_ENV`, `NODE_PORT`, `NODE_HOST`, `NODE_DB_URI`, `NODE_MONGODB_PORT`, `NODE_LOG_LEVEL` and `NODE_LOG_PERSONAL_FIELDS` so each test starts from an unset environment.
- **`isRelaxedEnvironment`**
  - Relaxed only for exactly `development` and `test`.
  - Strict for `production`, `staging`, `Production`, `dev`, `' development'` and `'test '`, and when `NODE_ENV` is unset. A typo must not turn the safety switches off.
- **`isTestEnvironment` / `nodeEnvironment`** — true only for exactly `test`. `nodeEnvironment()` returns `'test'` in that case.
- **`serverConfig()`**
  - `NODE_PORT` defaults to `3000`, and `'8081'` is read as `8081`.
  - `'0'`, `'70000'`, `'abc'` and `'3000x'` throw an error mentioning `NODE_PORT`.
  - `NODE_HOST` is not set by default, which binds every interface.
- **`databaseConfig()`**
  - Defaults: host `127.0.0.1`, port `27017`, name `boilerplate-node-backend`.
  - A blank `NODE_DB_URI` is read as unset (the `npm run host` case).
  - A non-numeric `NODE_MONGODB_PORT` throws an error mentioning `NODE_MONGODB_PORT`.
- **`loggingConfig()`**
  - `NODE_LOG_PERSONAL_FIELDS` defaults to `'hash'`. An unrecognised value such as `'sha256'` throws.
  - `NODE_LOG_LEVEL` is read case-insensitively (`DEBUG` becomes `debug`). An unknown level such as `loud` throws an error mentioning `NODE_LOG_LEVEL`.

## Relationships
- Tests `src/infrastructure/runtime/config.ts` through `@infrastructure/runtime/config`. It imports `databaseConfig`, `isRelaxedEnvironment`, `isTestEnvironment`, `loggingConfig`, `nodeEnvironment` and `serverConfig`.
- Uses `withoutEnvironmentInThisFile` and `setEnvironment` from the test-support environment helpers (`tests/support/environment.ts`, imported as `@tests/environment`) to isolate and set environment variables per test.

## Notes
- Tests set variables only through `setEnvironment`, and the config functions are called fresh in each test. The slices appear to be read from the environment on each call rather than cached.
- Invalid values are expected to fail loudly with errors naming the offending variable. The aim is to avoid silent misconfiguration, for example a broken Mongo URI built from a junk port.
