---
source: scripts/scaffold/templates-documentation-tests.ts
source_sha256: 0ceabc995faa38e3c765b793f5ef3f8d6409d940796330768976234dd973ad46
context_sha256: 51ceba97045732b8eaea0b0ccc72d9443f080e732369f411456ccb07d64f1f23
generated_at: 2026-12-14T07:25:23.953362+00:00
model: claude-code:claude-sonnet-5-5
---

# scripts/scaffold/templates-documentation-tests.ts

## Purpose
Holds the text templates for the documentation page and the smoke tests of a newly scaffolded module. Each export is a pure function that takes the module's names (and sometimes the scaffold options) and returns a string. A scaffolder elsewhere writes that string to disk. The templates are plain template literals, and generated comments avoid backticks.

## Key elements
- `documentationPage(names, options)` returns the Markdown page for `docs/modules`. It includes:
  - front matter and the module's summary;
  - an "At a glance" tip block with TODO placeholders;
  - `module-graph:<kebab>:start/end` markers and `permissions:start/end` markers, which `regenerate` fills;
  - a "story" placeholder section;
  - a Mermaid pipeline diagram (admin → gate → `requirePermission` → controller → service → repository → entity). The service node mentions an audit row only when `options.audit` is set;
  - "Read next" links.
- `routesTest(names)` returns a route-table unit test. It checks the exact list and order of the six endpoints (`GET /`, `GET /:id`, `POST /`, `PUT /:id`, `PATCH /:id`, `DELETE /:id`). It also checks that each route sits below an identity guard and carries `requirePermissionGuard`, and that the list uses `privateNoCache` and no `setCache*`.
- `factoriesTest(names)` returns a test for `make<Entity>`. It checks that defaults apply, that overrides win, and that the optional `notes` field stays absent.
- `domainTest(names)` returns a test for `<entityCamel>ActionsFor`, which should echo the permission keys it is given.
- `serviceTest(names)` returns an integration test of the service against a real database (`setupTestDb`). It covers:
  - create trims the name and returns `actions`;
  - search;
  - getById as a guest, who gets all actions false;
  - merge versus null-clear on update;
  - 404 on a missing id for update and remove, and null for a read;
  - remove.
- `contractTest(names)` returns an HTTP contract test for `names.basePath`, checked against `openapi.yaml`. It uses a `createViaApi` helper and starts with a `POST` case that expects 201, a `Location` header and `actions`. The rest of the template is not shown in the source I was given.

## Relationships
- `names.ts`: supplies the `ModuleNames` type. The templates use `kebab`, `entity`, `entityCamel` and `basePath`.
- `options.ts`: supplies the `ScaffoldOptions` type. Only `documentationPage` uses it, reading `summary` and `audit`.
- `plan.ts`: is a graph neighbor. This file's content shows no direct interaction with it. It is probably where these template functions are consumed.

## Notes
- Backticks and `${}` inside the generated output are escaped (`\``, `\${`) because the templates are themselves template literals.
- The generated tests import helpers from the `@tests/*` aliases and from `@modules/<kebab>/...`. They are only meaningful inside a project that provides those.
- The route test uses positional assertions on purpose, because per-route middleware alone would pass whatever order the routes were typed in.
- The contract test deliberately has no bare 401/403 cases. A shared authorization sweep (`tests/contract/authorization-contract.test.ts`) covers those.
