---
source: package.json
source_sha256: 18ee58d89011470987dd006196f286945e7dc3d9a24b117f3ce6a33257e80420
context_sha256: bc05edd75ecee8588d1165f158f2c54da37658fab7fa62b643f3829d7fea91cb
generated_at: 2026-12-14T07:02:01.954087+00:00
model: claude-code:claude-sonnet-5-5
---

# package.json

## Purpose
Manifest for `boilerplate-node-api-mongodb-mongoose` (v3.0.0, AGPL-3.0-or-later). It declares the entry point (`src/main.ts`), a large set of npm scripts covering development, testing, contract validation, code generation, database operations, containers, docs and quality gates, and the runtime and dev dependencies for a TypeScript Express + MongoDB/Mongoose API.

## Key elements
- **Entry point**: `main` is `src/main.ts`. TypeScript runs through `tsx`, and `start` uses `node --import tsx src/main.ts`.
- **Run scripts**:
  - `dev` and `dev:docker`: watch mode, the latter via `nodemon --legacy-watch`.
  - `dev:worker`, `dev:worker:heavy` and `dev:worker:docker`: run `src/worker.ts`. The heavy variant sets `NODE_WORKER_ROLE=heavy` and `NODE_WORKER_PORT=3011`.
  - `debug`: runs with `--inspect-brk`.
  - `host`: clears the DB and Redis URLs and points them at 127.0.0.1, then runs another npm script.
- **E2E and demo**: `e2e:serve`, `e2e:live`, `e2e:worker` and `e2e:worker:heavy` set `NODE_E2E_RUN=1`. `demo` runs `scenarios/run-server.ts`.
- **Static checks**:
  - `ts-check`, `lint` (zero warnings allowed) and `prettier:check`.
  - OpenAPI linting with Spectral: `lint:openapi` and `lint:openapi:modules`.
  - AsyncAPI linting: `lint:asyncapi`, `lint:asyncapi:names` and `lint:asyncapi:modules`.
  - `check`: artifact freshness, AsyncAPI breaking-change check, spec-identity, doc references, and three dependency-cruiser runs.
- **Generation**: `regenerate`, `contracts:bundle`, `gen:api` (Orval plus generated error codes, content types, upload types, redirect query and permission vocabulary), `gen:asyncapi`, and `check:generated`.
- **Testing**: `test` chains the unit, cross-cutting, integration, contract and fuzz suites through `scripts/testing/run-suite.ts`. Other scripts cover staged tests, random ordering, Prism smoke tests, and the replica, broker and storage Jest configs. `bench` runs k6 in a container.
- **Mutation and audit**: Stryker-based `mutation*` scripts, and `audit:*` scripts for shallow code, unused code (knip), duplicates (jscpd), tier parity and test honesty.
- **Database and ops**: `db:sync`, `db:sync-media`, `db:bootstrap`, `deploy:setup`, `scenario:apply`, `job`, `tool` and `setup`.
- **Containers and docs**: `compose*` scripts use `${CONTAINER_ENGINE:-podman}`. There are also drill scripts (`backup:drill`, `dependency:drill`, `deploy:drill`), `k8s:rig` and VitePress `docs:*`.
- **Aggregate gates**: `complete`, `complete:static`, `complete:static:gates`, `complete:fix`, `complete:manual`, `complete:light:fix` and `complete:light:gates`.
- **Lifecycle hooks**: `postinstall` runs `scripts/regenerate-artifacts.ts --install`, and `prepare` runs `husky`.
- **Dependencies** (the visible portion):
  - Core stack: express 5, mongoose 9, mongodb, helmet, cors, cookie-parser, express-rate-limit, multer, ejs, nodemailer, amqplib and prom-client.
  - Auth and security: `@casl/ability`, `@casl/mongoose` and altcha-lib.
  - Other services: `@aws-sdk/client-s3`, i18next and posthog-node.
  - Observability: the OpenTelemetry packages (`sdk-node`, OTLP HTTP trace exporter, and express, http, mongoose and redis instrumentations).
- **devDependencies**: Jest 30, ts-jest, SWC, Stryker, ESLint 10 with several plugins, Prettier, TypeScript ~6.0, Orval, Spectral, AsyncAPI tooling, Prism, dependency-cruiser, knip, jscpd, husky, commitlint, lint-staged, VitePress and mongodb-memory-server.

## Relationships
- `src/app.ts` and the `src/app/*` modules (`routes`, `security`, `static-assets`, `error-handling`, `request-context`, `telemetry`) rely on dependencies declared here. The packages include express, helmet, cors, cookie-parser, express-rate-limit and ejs, plus the OpenTelemetry API.
- `src/infrastructure/runtime/otel-sdk.ts` and its test `tests/unit/infrastructure/runtime/otel-sdk.test.ts` use the `@opentelemetry/*` packages listed here.
- `src/infrastructure/runtime/server-lifecycle.ts` supports the server that the `dev`, `start` and `e2e:*` scripts launch.
- `src/infrastructure/adapters/image.ts` depends on the packages declared here. The visible portion doesn't show which image library it uses.
- `scenarios/support/demo.ts` belongs to the `scenarios/` tooling driven by the `demo`, `e2e:live` and `scenario:apply*` scripts.

## Notes
- `npm install` triggers `postinstall`, which regenerates artifacts, and `prepare`, which installs husky hooks.
- `gen:api` runs `rm -rf ./api.generated` before regenerating.
- The container scripts default to podman and honor `CONTAINER_ENGINE`.
- `host` is a prefix script. Run it as `npm run host <script>` to run a script against local Mongo and Redis.
