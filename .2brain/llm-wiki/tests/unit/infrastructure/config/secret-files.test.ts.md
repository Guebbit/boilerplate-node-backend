---
source: tests/unit/infrastructure/config/secret-files.test.ts
source_sha256: 53e804b274dcf556fdcba9aa8176cda77383acbd2d6d861c6f9a2ca0d7caf0f2
context_sha256: 7399b056f0e2109242cec60645c919a7248f71b70e270edd66bec2305f53138c
generated_at: 2026-12-14T13:45:35.171240+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/config/secret-files.test.ts

## Purpose
Unit tests for `resolveSecretFiles` in `src/infrastructure/config/secret-files.ts`. They pin the loader's contract. `NODE_X_FILE` stands in for `NODE_X`, the file wins, and the input environment and `process.env` are never mutated. A tool's own `*_FILE` variable is left alone, and secret values never appear in error messages. The file also tests merging a password into its connection URL.

## Key elements
- `secretFile(name, content)` writes a file into a per-test temp directory and returns its absolute path. `directory` is created in `beforeEach` and removed in `afterEach`, or inline with try/finally in the suites that don't use those hooks.
- `describe('resolveSecretFiles')` covers file reading:
  - Strips exactly one trailing newline and keeps all other whitespace.
  - The file overrides a set variable.
  - An empty file counts as unset, so the variable keeps its own value.
  - A blank `NODE_X_FILE` is ignored.
  - Non-app variables such as `GIT_INDEX_FILE` pass through untouched.
  - An unreadable file throws an error naming the variable, the path and the error code (`ENOENT`), never a value.
  - The input object is not mutated.
- `describe('a password merged into its URL')` covers merging:
  - A table test over `NODE_DB_URI`, `NODE_REDIS_URL`, `NODE_RABBITMQ_URL` and `NODE_RATE_LIMIT_REDIS_URL` with their `*_PASSWORD` variables, checking that the password is percent-encoded.
  - The URL's existing user is kept.
  - A user-less URL gets an empty user (`redis://:secret@host`).
  - An existing password is replaced.
  - Multi-host Mongo URIs, `mongodb+srv` URIs and AMQP URLs are handled.
  - Unparseable URLs are returned unchanged.
  - A URL with no password variable is left alone.
  - A password with no URL does nothing.
  - The password can come from `NODE_DB_PASSWORD_FILE`.
- `describe('through the config store')` runs integration-style checks with `setEnvironment`:
  - `databaseConfig()` returns the merged URI, `process.env.NODE_DB_PASSWORD` stays undefined, and `currentEnvironment()` holds the resolved password.
  - `assertConfig` for the production boot gate judges file-supplied values. A non-empty SMTP password file passes, and an empty one fails with `NODE_SMTP_PASS`.

## Relationships
- Tests `resolveSecretFiles` from `src/infrastructure/config/secret-files.ts`.
- Uses `currentEnvironment` from `src/infrastructure/config/store.ts` to inspect the resolved environment.
- Uses `setEnvironment` from `@tests/environment` (the `tests/support/environment.ts` helper) to load an environment through the store.
- Uses `assertConfig` from `src/infrastructure/config/define.ts` to run the boot-gate check.
- Uses `mailConfig` and `antibotConfig` (their `.slice`) from `src/infrastructure/adapters/config.ts` as the slices passed to `assertConfig`.
- Uses `databaseConfig` from `src/infrastructure/runtime/config.ts` to read the resolved DB URI.

## Notes
- The tests check that the file value and the merged URL are visible through the store but not written back to `process.env`.
- The password-merge tests use `URL.parse` for the percent-encoding check. The multi-host Mongo case is noted as something the WHATWG URL refuses, so that case's expected output is a literal string.
- The boot-gate test builds a full production-like environment (SMTP host, user, sender, support email, altcha provider and a 32-character secret from a file). It varies only the SMTP password file.
