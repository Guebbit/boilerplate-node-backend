---
source: package.json
generated_at: 2026-12-19T04:24:07.366568+00:00
model: claude-code:claude-sonnet-5-5
---

# package.json

## Purpose
npm manifest for `boilerplate-node-api-mongodb-mongoose` (v3.0.0, AGPL-3.0-or-later). It declares the entry point (`src/main.ts`), the full set of npm scripts used to develop, test, lint, generate contracts, operate, and document the project, and the runtime and dev dependencies. TypeScript is run directly through `tsx`, with no build step visible in the scripts.

## Key elements
- **Entry and run scripts**
  - `main` is `src/main.ts`.
  - `dev`, `dev:docker` (nodemon with legacy watch), `start` (`node --import tsx`) and `debug` (`--inspect-brk`) run the API.
  - `dev:worker`, `dev:worker:heavy` and `dev:worker:docker` run `src/worker.ts`. The heavy variant sets `NODE_WORKER_ROLE=heavy` and `NODE_WORKER_PORT=3011`.
  - `host` is a wrapper that blanks `NODE_DB_URI` and `NODE_REDIS_URL` and points Mongo and Redis at 127.0.0.1 before running another npm script.
- **E2E and demo**
  - `e2e:serve`, `e2e:live`, `e2e:worker` and `e2e:worker:heavy` set `NODE_E2E_RUN=1`.
  - `demo` runs `scenarios/run-server.ts`.
- **Static quality**
  - `ts-check`, `lint` (eslint with `--max-warnings 0`), `prettier:check` and `prettier:fix`.
  - OpenAPI linting uses spectral (`lint:openapi`, `lint:openapi:modules`).
  - AsyncAPI linting has `lint:asyncapi`, `lint:asyncapi:names` and `lint:asyncapi:modules`.
- **Consistency gates**
  - `check:contracts`, `check:pairing`, `check:docs-links`, `check:architecture` (dependency-cruiser with three configs), `check:workflows`, `check:expiry` and `check:unpushed`.
  - `verify:consistency` chains all of them.
- **Code generation**
  - `regenerate` and `check:generated`.
  - `gen:api` runs orval, then generates error-codes, request-content-types, upload-types, redirect-query and the permission vocabulary into `api.generated/`.
  - `gen:asyncapi` generates AsyncAPI types into a `.generated.ts` file under `src/types/`.
  - `contracts:bundle` builds the contract bundles.
- **Testing**
  - `test` runs unit, cross-cutting, integration, contract and fuzz suites via `scripts/testing/run-suite.ts`.
  - Mutation testing: `mutation`, `mutation:full`, `mutation:check` and `mutation:pull`.
  - Separate jest configs back `test:replicas`, `test:broker` and `test:storage`. `test:prism` is a Prism smoke test.
  - `bench` runs k6 in a container.
- **Audits:** `audit:shallow`, `audit:unused` (knip), `audit:duplicates` (jscpd), `audit:check-clean`, `audit:tier-parity` and `audit:test-candidates`.
- **Data and ops**
  - DB: `db:sync`, `db:sync-media`, `db:bootstrap`, `deploy:setup`, `scenario:apply` and `scenario:apply:reset`.
  - Tools: `job`, `tool`, `setup` and `scaffold:module`.
  - Containers: `compose*` scripts use `${CONTAINER_ENGINE:-podman}`.
  - Drills and rigs: `backup:drill`, `dependency:drill`, `deploy:drill` and `k8s:rig`.
  - VitePress docs: `docs:dev`, `docs:build` and `docs:preview`.
- **Aggregate gates**
  - `complete:static`, `complete:static:gates`, `complete`, `complete:fix`, `complete:manual`, `complete:light:fix` and `complete:light:gates`.
- **Lifecycle hooks:** `postinstall` runs `scripts/regenerate-artifacts.ts --install`. `prepare` runs `husky`.
- **Dependencies** (the visible part)
  - Data and auth: AWS S3 client, CASL (`@casl/ability`, `@casl/mongoose`), `amqplib` and `altcha-lib`.
  - HTTP: `cookie-parser` and `cors`.
  - OpenTelemetry: API, core, resources, `sdk-node`, `sdk-trace`, semantic-conventions, the OTLP HTTP trace exporter and instrumentations for express, http, mongoose and redis.
- **devDependencies:** TypeScript `~6.0.0`, ESLint 10 with plugins, Jest 30 with SWC and ts-jest, Stryker, AsyncAPI and OpenAPI tooling, orval, Prism, Redocly, dependency-cruiser, knip, jscpd, husky, commitlint, lint-staged, `mongodb-memory-server`, supertest, fast-check and VitePress.

## Relationships
- The OpenTelemetry dependencies correspond to `src/infrastructure/runtime/otel-sdk.ts` and its test `tests/unit/infrastructure/runtime/otel-sdk.test.ts`, and to `src/app/telemetry.ts`.
- The runtime and HTTP dependencies (`cookie-parser`, `cors`, and the Express types in `devDependencies`) support the app layer: `src/app.ts` and the modules under `src/app/` (`routes.ts`, `security.ts`, `error-handling.ts`, `request-context.ts`, `static-assets.ts`). `src/infrastructure/runtime/server-lifecycle.ts` is the runtime counterpart.
- `src/infrastructure/adapters/image.ts` and the `scenarios/support/demo.ts` helper are in the same dependency graph. The `demo` and `e2e:live` scripts target the `scenarios/` directory.

## Notes
- `postinstall` regenerates artifacts, so `npm install` has side effects beyond installing packages.
- `gen:api` starts with `rm -rf ./api.generated`, so the directory is rebuilt from scratch each time.
- `bench`, `compose` and the drills default to Podman. Set `CONTAINER_ENGINE` to override.
- `check:architecture` runs dependency-cruiser three times, each with a different config for `src`/`tests`, `src/modules` and the contracts bootstrap script.
- `host` is a prefix runner, for example `npm run host dev`. It rewrites DB and Redis connection env vars for running outside containers.
