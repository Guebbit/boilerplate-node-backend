---
source: package.json
source_sha256: dfbfe41d974d63a5053e43d867325de2aaec71af93010b6dbc269273a8dd6519
context_sha256: bc05edd75ecee8588d1165f158f2c54da37658fab7fa62b643f3829d7fea91cb
generated_at: 2026-12-24T04:14:21.563140+00:00
model: claude-code:claude-sonnet-5-5
---

# package.json

## Purpose
npm manifest for `boilerplate-node-api-mongodb-mongoose` (v3.0.0, AGPL-3.0-or-later). It declares the entry point (`src/main.ts`), the dependency set, and a large catalog of npm scripts that serve as the project's command interface for running the API and workers, testing, linting, contract generation, database tasks, container tooling, and quality gates.

## Key elements
- **Entry point**: `main` is `src/main.ts`. `start` runs it with `node --import tsx`. A separate worker entry, `src/worker.ts`, has its own scripts, including a `heavy` role configured via `NODE_WORKER_ROLE` and `NODE_WORKER_PORT=3011`.
- **Run and dev scripts**: `dev` (tsx watch), `dev:docker` (nodemon with legacy watch), `dev:worker*`, `debug` (`--inspect-brk`), and `demo` (`scenarios/run-server.ts`). `host` is a wrapper that overrides the Mongo and Redis env vars to point at `127.0.0.1` before running another script.
- **E2E**: `e2e:serve`, `e2e:live`, `e2e:worker` and `e2e:worker:heavy` set `NODE_E2E_RUN=1`.
- **Static checks**: `ts-check`, `lint` (max-warnings 0), `lint:fix`, `prettier:*`, `lint:openapi*` (Spectral), and `lint:asyncapi*`.
- **Contracts and generation**:
  - `contracts:bundle`, `regenerate` and `check:contracts`.
  - `gen:api` runs orval and then several `scripts/contracts/generate-*` scripts, ending with `gen:permission-vocabulary`.
  - `gen:asyncapi` generates AsyncAPI types via `scripts/contracts/generate-asyncapi-types.ts`.
- **Consistency checks**: `check:pairing`, `check:docs-links`, `check:architecture` (dependency-cruiser with three configs), `check:workflows`, `check:expiry`, `check:unpushed`, and `check:generated`. `verify:consistency` chains most of these.
- **Testing**: `test` chains `test:unit`, `test:cross-cutting`, `test:integration`, `test:contract` and `test:fuzz`, all via `scripts/testing/run-suite.ts`. Other scripts are `test:staged`, `test:prism`, `test:replicas`, `test:broker`, `test:storage` (separate Jest configs), `mutation*` (Stryker), `bench` (k6 in a container) and the `audit:*` scripts (knip, jscpd, and others).
- **Database and ops**: `db:sync`, `db:sync-media`, `db:bootstrap`, `deploy:setup`, `scenario:apply[:reset]`, `job`, `tool` and `setup`.
- **Containers and docs**: `compose*` (podman by default, or `CONTAINER_ENGINE`), `backup:drill`, `dependency:drill`, `deploy:drill`, `k8s:rig`, and `docs:dev|build|preview` (VitePress).
- **Aggregate gates**: `complete`, `complete:static`, `complete:fix`, `complete:manual` and `complete:light:*`.
- **Lifecycle hooks**: `postinstall` runs `scripts/regenerate-artifacts.ts --install`, and `prepare` runs `husky`.
- **Dependencies**: runtime packages visible include the AWS S3 client, CASL (`@casl/ability`, `@casl/mongoose`), the OpenTelemetry API, SDK, exporter and instrumentations (express, http, mongoose, redis), `altcha-lib`, `amqplib`, `cookie-parser`, `cors` and `disposable-email-domains-js`. Dev dependencies cover TypeScript ~6.0, ESLint 10, Jest 30, Stryker, Spectral, Prism, orval, AsyncAPI tooling, dependency-cruiser, knip, jscpd, VitePress, husky, commitlint and lint-staged.

## Relationships
- The OpenTelemetry dependencies back `src/infrastructure/runtime/otel-sdk.ts` (tested in `tests/unit/infrastructure/runtime/otel-sdk.test.ts`) and `src/app/telemetry.ts`.
- The `cors` and `cookie-parser` packages (with their `@types`) are consistent with the Express app setup in `src/app.ts` and `src/app/security.ts`.
- `src/app.ts` and the `src/app/*` modules (routes, error handling, request context, static assets) make up the application layer that the entry point (`main`) loads.
- `src/infrastructure/runtime/server-lifecycle.ts` sits in the same runtime layer that the start and dev scripts launch.
- `scenarios/support/demo.ts` belongs to the `scenarios/` tree used by the `demo`, `e2e:live`, `scenario:apply` and related scripts.
- `src/infrastructure/adapters/image.ts` is an adapter file, and the manifest's S3 client and media sync script (`db:sync-media`) are in the same storage and media area.

## Notes
- Scripts rely on `tsx` rather than a compile step. `start` also runs TypeScript directly via `--import tsx`.
- `postinstall` regenerates artifacts on every install, so a fresh `npm install` triggers `scripts/regenerate-artifacts.ts`.
- `compose`, `backup`-style and `bench` scripts default to Podman, and `CONTAINER_ENGINE` overrides it.
- `host` is meant to be used as `npm run host <script>`. It blanks `NODE_DB_URI` and `NODE_REDIS_URL` and sets the Mongo and Redis hosts to `127.0.0.1`.
- `check:architecture` enforces layering with dependency-cruiser. It uses separate configs for `src/modules` and for the contract bundling script.
- `@stoplight/spectral-rulesets` is pinned to an exact version (`1.22.7`), while most other dependencies use caret ranges.
