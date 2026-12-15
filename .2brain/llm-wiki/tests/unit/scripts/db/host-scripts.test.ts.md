---
source: tests/unit/scripts/db/host-scripts.test.ts
source_sha256: 32d2b2f8ead391e016bff2c0943c11e951dcd56f11f0ce05263f61f8d638b2af
context_sha256: 04f5b8e954a5de6773d35a89d872fce9389cf0ebf028260f26e1a28d174ef2dc
generated_at: 2026-12-14T14:09:56.320885+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/db/host-scripts.test.ts

## Purpose
Unit tests for the database URI resolver that backs `npm run host -- <script>`. That wrapper blanks `NODE_DB_URI` and redirects only the hostname, so the resolver must treat an empty URI as unset and fall through to the host/port/name variables from `.env`. These tests pin that behavior.

## Key elements
- `MONGO_VARS`: the four env vars that name the Mongo host (`NODE_DB_URI`, `NODE_MONGODB_HOST`, `NODE_MONGODB_PORT`, `NODE_MONGODB_NAME`).
- `beforeEach`: unsets all of `MONGO_VARS` via `setEnvironment`, so ambient values never decide a case.
- Test cases in the `database URI resolution` suite:
  - An explicit `NODE_DB_URI` wins over the fragments.
  - An **empty** `NODE_DB_URI` falls through to the fragments, giving `mongodb://localhost:27017/renamed-db`. This is the check that makes `:host` work.
  - A renamed database (`my-actual-data`) is honoured, and the result does not contain `boilerplate-node-backend`.
  - With nothing configured, the default is `mongodb://127.0.0.1:27017/boilerplate-node-backend`.

## Relationships
- `src/infrastructure/runtime/database.ts`: provides `getDatabaseUri`, the function under test.
- `tests/support/environment.ts`: provides `setEnvironment`, which the tests use to set or unset env vars. The file imports it through the `@tests/environment` alias.

## Notes
- The empty-URI test is separate on purpose. The comment says someone might "correct" the resolver's check to `!== undefined`, which would break `:host`.
- The renamed-database test guards against a hardcoded URI. That would seed `boilerplate-node-backend` while the developer's real database went untouched.
- The tests call `setEnvironment` repeatedly with one variable at a time rather than once with an object.
