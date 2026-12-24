---
source: tests/unit/scripts/db/host-scripts.test.ts
source_sha256: 908dcd9cdcec25699c701d2a9ab8158b232202cd8ed0bc1d8f696869c3d6dd5a
context_sha256: 04f5b8e954a5de6773d35a89d872fce9389cf0ebf028260f26e1a28d174ef2dc
generated_at: 2026-12-24T23:43:26.022061+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/scripts/db/host-scripts.test.ts

## Purpose
Unit tests for the database URI resolver that sits behind `npm run host -- <script>`. The wrapper blanks `NODE_DB_URI` and redirects only the hostname, so the resolver must fall through to the host/port/name fragments from `.env`. An empty URI must count as unset, and these tests pin that behavior.

## Key elements
- `MONGO_VARS`: the four env vars that name the Mongo host (`NODE_DB_URI`, `NODE_MONGODB_HOST`, `NODE_MONGODB_PORT`, `NODE_MONGODB_NAME`).
- `beforeEach`: calls `setEnvironment` to set all four to `undefined`, so ambient values never decide a case.
- Test `prefers an explicit NODE_DB_URI`: with `NODE_DB_URI` set to a `mongodb+srv://` URI and a `NODE_MONGODB_NAME` also set, `getDatabaseUri()` returns the explicit URI unchanged.
- Test `falls through to the fragments when NODE_DB_URI is EMPTY`: with an empty `NODE_DB_URI` plus host `localhost`, port `27017` and name `renamed-db`, the result is `mongodb://localhost:27017/renamed-db`. This is the check that makes `:host` work.
- Test `defaults host, port and name when nothing is configured`: with nothing set, the result is `mongodb://127.0.0.1:27017/boilerplate-node-backend`.

## Relationships
- Imports `getDatabaseUri` from `@infrastructure/runtime/database` (`src/infrastructure/runtime/database.ts`), the unit under test.
- Imports `setEnvironment` from `@tests/environment` (`tests/support/environment.ts`), which sets or unsets the environment variables for each case.

## Notes
- The empty-URI test is deliberately its own case. Changing the resolver's check to `!== undefined` would break `:host`, and a reader might make that change thinking an empty URI is a mistake.
- Each `setEnvironment` call sets one variable or a group of them. Passing `undefined` is how a variable is cleared.
