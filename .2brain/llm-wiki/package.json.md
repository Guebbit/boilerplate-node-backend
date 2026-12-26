---
source: package.json
generated_at: 2026-12-24T23:27:36.903632+00:00
model: claude-code:claude-sonnet-5-5
---

# package.json

## Purpose
The npm manifest for `boilerplate-node-api-mongodb-mongoose` (v3.0.0, AGPL-3.0-or-later). It declares the entrypoint (`src/main.ts`), dependencies, and a large set of npm scripts that drive development, testing, contract validation, code generation, database tooling, containers, docs, and CI-style quality gates. TypeScript is run directly through `tsx`.

## Key elements
- **Run and dev scripts**
  - `dev` runs `tsx watch src/main.ts`.
  - `dev:docker` uses nodemon with `--legacy-watch`.
  - `start` runs `node --import tsx src/main.ts`.
  - `debug` runs `tsx --inspect-brk`.
  - `host` overrides the Mongo and Redis env vars so the app can run against local hosts.
- **Worker scripts**
  - `dev:worker`, `dev:worker:heavy`, and `dev:worker:docker` run `src/worker.ts`.
  - The heavy worker sets `NODE_WORKER_ROLE=heavy` and `NODE_WORKER_PORT=3011`.
- **E2E and demo scripts**
  - `e2e:serve`, `e2e:live`, `e2e:worker`, and `e2e:worker:heavy` set `NODE_E2E_RUN=1`.
  - `demo` runs `scenarios/run-server.ts`.
  - `scenario:apply` and `scenario:apply:reset` run `scenarios/apply.ts`.
- **Static checks**
  - `ts-check`, `lint` (eslint with zero warnings allowed), and `prettier:check` / `prettier:fix`.
  - Spectral lint for OpenAPI (`lint:openapi`, `lint:openapi:modules`) and AsyncAPI (`lint:asyncapi*`).
- **Consistency and architecture checks**
  - `check:contracts`, `check:pairing`, `check:docs-links`, `check:architecture` (dependency-cruiser with three configs), `check:workflows`, `check:expiry`, and `check:unpushed`.
  - `verify:consistency` chains all of these.
- **Codegen**
  - `regenerate` and `check:generated`.
  - `gen:api` runs orval, then the generators for error codes, request content types, upload types, redirect query, and permission vocabulary, all into `api.generated/`.
  - `gen:asyncapi` generates AsyncAPI types into a `.generated.ts` file under `src/types/`.
  - `contracts:bundle` builds the contract bundles.
- **Tests**
  - `test` runs unit, cross-cutting, integration, contract, and fuzz suites.
  - Other test scripts: `test:contract:cookie` and `test:journeys:cookie` (`NODE_SESSION_MODE=cookie`), `test:prism`, `test:replicas`, `test:broker`, `test:storage`, and `test:staged`.
  - `mutation*` scripts use Stryker.
  - `audit:*` scripts cover shallow candidates, unused code (knip), duplicates (jscpd), and test-honesty candidates.
  - `bench` runs k6 in a container.
- **Data and ops**
  - `db:sync`, `db:sync-media`, `db:bootstrap`, `deploy:setup`, `job`, and `tool`.
  - `scaffold:module` and `measure:scaffold`.
  - `compose*` scripts use `${CONTAINER_ENGINE:-podman}`.
  - Drill scripts: `backup:drill`, `dependency:drill`, `deploy:drill`, and `k8s:rig`.
  - `docs:*` scripts use vitepress.
- **Aggregate gates**
  - `complete`, `complete:static`, `complete:static:gates`, `complete:fix`, `complete:manual`, `complete:light:fix`, and `complete:light:gates`.
- **Lifecycle hooks**
  - `postinstall` runs `scripts/regenerate-artifacts.ts --install`.
  - `prepare` runs `husky`.
- **devDependencies**
  - Tooling for ESLint (with boundaries, jest, jsdoc, regexp, and unicorn plugins), Prettier, Jest/ts-jest/swc, Stryker, Spectral, AsyncAPI, Redocly, Prism, orval, dependency-cruiser, knip, jscpd, commitlint, husky, vitepress, and TypeScript `~6.0.0`.
  - `mongodb-memory-server`, `supertest`, and `fast-check` for testing.
- **dependencies** (the visible portion)
  - AWS S3 client, CASL (`@casl/ability`, `@casl/mongoose`), and `@guebbit/js-toolkit`.
  - OpenTelemetry packages: api, core, OTLP HTTP trace exporter, sdk-node, resources, and instrumentation for express, http, mongoose, and redis.

## Relationships
- The `main` field and the `dev`, `start`, `debug`, and `e2e:serve` scripts launch the application entrypoint, which builds on `src/app.ts`.
- The OpenTelemetry dependencies match the telemetry code in `src/app/telemetry.ts`, `src/infrastructure/runtime/otel-sdk.ts`, and its unit test.
- `src/app.ts` and the `src/app/*` modules (routes, security, error-handling, request-context, static-assets) are part of the Express application that the run scripts start.
- `scenarios/support/demo.ts` falls under the `scenarios/` tooling used by `demo`, `e2e:live`, and `scenario:apply`.
- `src/infrastructure/runtime/server-lifecycle.ts` is part of the runtime started via these scripts.
- `src/infrastructure/adapters/image.ts` and `src/modules/account/session/device-label.ts` are application source files. `package.json` lists the packages they may use but does not reference them directly.
- Jest, through the `test:unit` script, runs the unit test `tests/unit/infrastructure/runtime/otel-sdk.test.ts`.

## Notes
- `postinstall` runs artifact regeneration, so `npm install` can modify generated files.
- `prepare` installs husky git hooks.
- `host` is a prefix script. Call it as `npm run host <script>`.
- `compose` and `bench` default to podman, not docker. Set `CONTAINER_ENGINE` to change that.
- `check:architecture` runs dependency-cruiser with three separate configs: the default one, `.dependency-cruiser.modules.cjs`, and `.dependency-cruiser.bootstrap.cjs`.
- `gen:api` deletes `./api.generated` before regenerating it.
