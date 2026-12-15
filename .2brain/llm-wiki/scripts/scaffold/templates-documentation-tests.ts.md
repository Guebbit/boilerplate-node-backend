---
source: scripts/scaffold/templates-documentation-tests.ts
source_sha256: 0ceabc995faa38e3c765b793f5ef3f8d6409d940796330768976234dd973ad46
context_sha256: 51ceba97045732b8eaea0b0ccc72d9443f080e732369f411456ccb07d64f1f23
generated_at: 2026-12-14T10:15:05.996766+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/scaffold/templates-documentation-tests.ts

## Purpose
Holds the text templates the module scaffolder uses to generate a new module's documentation page and its smoke tests. Each export is a function that takes the module's naming and scaffold options and returns file contents as a string. It follows the same conventions as the runtime templates: plain template literals, with no backticks in generated comments (backticks inside the output are escaped).

## Key elements
- `documentationPage(names, options)` — Markdown page for `docs/modules`. It has front matter, an "At a glance" tip with TODOs, empty `module-graph:<kebab>` and `permissions` marker blocks (filled later by `regenerate`), a "story" section, a Mermaid pipeline diagram, and "Read next" links. The diagram includes an "records an audit row" note on the service node only when `options.audit` is set. It uses `options.summary` as the intro.
- `routesTest(names)` — route-table unit test. It asserts the exact list of endpoints and their order (`GET /`, `GET /:id`, `POST /`, `PUT /:id`, `PATCH /:id`, `DELETE /:id`). It also asserts that every route sits below the identity gate and has `requirePermissionGuard`, and that the list route uses `privateNoCache` and no `setCache*` middleware. It mocks the cache and rate-limit middlewares through `@tests/routes`.
- `factoriesTest(names)` — tests `make<Entity>`. Defaults give a non-empty `name` and leave `notes` absent, and an override wins.
- `domainTest(names)` — tests `<entityCamel>ActionsFor`, which should echo the `update`/`delete` permit keys for all four combinations, with no database.
- `serviceTest(names)` — integration test of `<entityCamel>Service` against a real DB (`setupTestDb`). It covers:
  - create trims the name
  - search returns rows with their `actions`
  - `getById` returns the record, and a guest sees no actions
  - an update merge keeps omitted fields, and `null` clears one
  - 404 for a missing id on update and remove, and `null` for a read
  - remove deletes the record
- `contractTest(names)` — HTTP contract test for `names.basePath`, judged against `openapi.yaml`. It uses `@tests/contract`, `api`, `authenticateAs` and a `createViaApi` helper. It starts with the `POST` 201 case (Location header and the record with actions). The file continues beyond what is shown here.

## Relationships
- `names.ts` — supplies the `ModuleNames` type (`kebab`, `entity`, `entityCamel`, `basePath`), which every template interpolates.
- `options.ts` — supplies the `ScaffoldOptions` type. Only `documentationPage` reads it (`summary`, `audit`).
- `plan.ts` — a graph neighbor of this file. The visible code does not show how it uses these templates, though it presumably maps them to output files.

## Notes
- The generated tests import the scaffolded module's own paths (`@modules/<kebab>/routes`, `factories`, `domain`, `services`) and shared helpers from `@tests/*`. A module must therefore expose those files and export names for the tests to compile.
- The generated tests assume a `name` and an optional `notes` field on the entity.
- The contract test deliberately omits bare 401/403 cases, since the shared authorization sweep (`tests/contract/authorization-contract.test.ts`) covers them.
- Inside the template literals, generated backticks and `${...}` are escaped (`\``, `\${`) so they land in the output rather than being evaluated by this file.
