---
source: tests/unit/scripts/db/host-scripts.test.ts
source_sha256: 32d2b2f8ead391e016bff2c0943c11e951dcd56f11f0ce05263f61f8d638b2af
context_sha256: 04f5b8e954a5de6773d35a89d872fce9389cf0ebf028260f26e1a28d174ef2dc
generated_at: 2026-12-14T09:24:24.746546+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/db/host-scripts.test.ts

## Purpose
Unit tests for the database URI resolver that backs `npm run host -- <script>`. The wrapper blanks `NODE_DB_URI` and redirects only the hostname, so the resolver must treat an empty URI as unset and fall back to the host/port/name variables from `.env`. These tests pin that behavior.

## Key elements
- `MONGO_VARS`: the four env vars that name the Mongo host (`NODE_DB_URI`, `NODE_MONGODB_HOST`, `NODE_MONGODB_PORT`, `NODE_MONGODB_NAME`).
- `beforeEach`: unsets all `MONGO_VARS` via `setEnvironment`, so ambient values never influence a case.
- Test cases in `describe('database URI resolution')`:
  - An explicit `NODE_DB_URI` wins over the fragment variables.
  - An **empty** `NODE_DB_URI` falls through to the fragments and yields `mongodb://localhost:27017/renamed-db`.
  - A renamed database (`my-actual-data`) is honoured and the default name `boilerplate-node-backend` does not appear.
  - With nothing configured, the result is `mongodb://127.0.0.1:27017/boilerplate-node-backend`.

## Relationships
- `src/infrastructure/runtime/database.ts`: provides `getDatabaseUri`, the function under test.
- `tests/support/environment.ts`: provides `setEnvironment`, used to set and unset env vars. It is imported via the `@tests/environment` alias. Passing `undefined` as a value clears a variable.

## Notes
- The empty-URI case is deliberately its own test. It guards against someone "fixing" the resolver's check to `!== undefined`, which would break `:host`.
- The renamed-database test describes the failure mode of a hardcoded URI: seeding a database the developer did not intend to touch.
- The defaults are host `127.0.0.1`, port `27017` and name `boilerplate-node-backend`.
