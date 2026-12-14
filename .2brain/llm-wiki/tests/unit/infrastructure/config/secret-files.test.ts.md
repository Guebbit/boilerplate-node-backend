---
source: tests/unit/infrastructure/config/secret-files.test.ts
source_sha256: 53e804b274dcf556fdcba9aa8176cda77383acbd2d6d861c6f9a2ca0d7caf0f2
context_sha256: 7399b056f0e2109242cec60645c919a7248f71b70e270edd66bec2305f53138c
generated_at: 2026-12-14T09:03:12.563955+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/infrastructure/config/secret-files.test.ts

## Purpose
Unit tests for `resolveSecretFiles` in `src/infrastructure/config/secret-files.ts`. They pin the loader's contract: `NODE_X_FILE` stands in for `NODE_X`, the file wins, nothing is written back to `process.env`, a tool's own `*_FILE` variable is left alone, and no secret value appears in an error. They also cover how a password is merged into its connection URL, and how the resolved values reach the config store and the production boot gate.

## Key elements
- **`directory` / `secretFile(name, content)`**: a per-case temp directory (`mkdtempSync` under `tmpdir()`) and a helper that writes a secret file there and returns its absolute path.
- **`describe('resolveSecretFiles')`**: file-reading behavior.
  - Strips exactly one trailing newline and keeps all other whitespace.
  - The file overrides a variable that is also set.
  - An empty file counts as unset, so the variable keeps its own value.
  - A blank `NODE_X_FILE` is ignored.
  - Variables outside the app namespace (e.g. `GIT_INDEX_FILE`) pass through untouched.
  - An unreadable file throws an error naming the variable, path and error code (`ENOENT`) but no value.
  - The input object is not mutated.
- **`describe('a password merged into its URL')`**: covers four URL/password pairs, `NODE_DB_URI`, `NODE_REDIS_URL`, `NODE_RABBITMQ_URL` and `NODE_RATE_LIMIT_REDIS_URL`, each with its `*_PASSWORD`.
  - The password is percent-encoded.
  - An existing user is kept; a user-less URL gets an empty user (`redis://:secret@host`).
  - An existing password is replaced.
  - Multi-host Mongo URIs and `mongodb+srv` URIs are handled.
  - Unparseable URLs are returned as they were.
  - With no password given, the URL is untouched; with a password but no URL, nothing is created.
  - The password can come from a `*_PASSWORD_FILE`.
- **`describe('through the config store')`**:
  - `databaseConfig()` returns the merged URL, `process.env.NODE_DB_PASSWORD` stays undefined, and `currentEnvironment()` holds the resolved password.
  - The production boot gate (`assertConfig` over the mail and antibot slices) judges file-supplied values. A non-empty SMTP password file passes, and an empty one throws an error matching `NODE_SMTP_PASS`.

## Relationships
- Tests `resolveSecretFiles` from `src/infrastructure/config/secret-files.ts`.
- `src/infrastructure/config/store.ts`: `currentEnvironment()` exposes the resolved environment that `setEnvironment` builds.
- `tests/support/environment.ts`: supplies `setEnvironment` (imported as `@tests/environment`), which seeds the store and resolves files.
- `src/infrastructure/config/define.ts`: `assertConfig(slices)` is the boot gate under test.
- `src/infrastructure/adapters/config.ts`: `mailConfig` and `antibotConfig` provide the slices for the boot-gate case.
- `src/infrastructure/runtime/config.ts`: `databaseConfig()` is the slice accessor used to check the merged URL.

## Notes
- The first `describe` block creates and removes its temp directory in `beforeEach`/`afterEach`. The URL-merge file case and the store cases create `directory` and clean it up with their own `try/finally`.
- `URL.parse` is used only to check the encoded password on the four standard URL pairs. The multi-host Mongo case asserts on the exact string instead, because the WHATWG URL parser refuses that form.
- The boot-gate case reflects that production supplies these secrets only as files.
