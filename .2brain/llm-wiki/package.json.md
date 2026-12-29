---
source: package.json
source_sha256: 14b27327eb02b073faff75824921446a82f6ea5936c05a6fe284673d9c0a00f0
context_sha256: 9ff547cf3b48970974c9798a1c5437fd7c25cbd426c9f5944756081d1a33b6d4
generated_at: 2026-12-29T05:36:10.384224+00:00
model: claude-code:claude-sonnet-5-5
---

# package.json

## Purpose
npm manifest for `boilerplate-node-api-mongodb-mongoose` (v2.0.0, AGPL-3.0-or-later). It declares the entry point (`src/main.ts`), the dependencies, and a large set of npm scripts that drive development, code generation, linting, contract validation, testing, database setup, Docker/Compose operations, docs and CI-style gates. The project runs TypeScript directly through `tsx`.

## Key elements
- **Entry and run scripts**
  - `main` is `src/main.ts`.
  - `dev` runs `tsx watch src/main.ts`.
  - `dev:docker` uses `nodemon --legacy-watch`.
  - `start` runs `node --import tsx src/main.ts`.
  - `debug` runs `tsx --inspect-brk`.
  - `dev:worker`, `dev:worker:heavy` and `dev:worker:docker` run `src/worker.ts`. The heavy variant sets `NODE_WORKER_ROLE=heavy` and `NODE_WORKER_PORT=3011`.
  - `e2e:*` scripts set `NODE_E2E_RUN=1`.
  - `demo` runs `scenarios/run-server.ts`.
  - `host` is a `cross-env` wrapper that clears `NODE_DB_URI` and `NODE_REDIS_URL`, and points `NODE_MONGODB_HOST` and `NODE_REDIS_HOST` at 127.0.0.1. It then runs the named npm script.
- **Quality gates**
  - `ts-check` runs `tsc --noEmit`.
  - `lint` runs ESLint with `--max-warnings 0`. `prettier:check` and `prettier:fix` run Prettier.
  - `lint:openapi*` and `lint:asyncapi*` run Spectral rulesets, and `lint:asyncapi` also runs `tsx scripts/contracts/validate-asyncapi.ts`.
  - `check:architecture` runs dependency-cruiser with three configs: the default, `.dependency-cruiser.modules.cjs` and `.dependency-cruiser.bootstrap.cjs`.
  - `check:contracts`, `check:pairing`, `check:docs-links`, `check:workflows`, `check:expiry` and `check:unpushed` are further checks. `verify:consistency` chains all of them.
  - `complete`, `complete:static`, `complete:fix`, `complete:light:*` and `complete:manual` are aggregate pipelines.
- **Codegen**
  - `regenerate` and `check:generated` handle generated artifacts.
  - `gen:api` runs orval, then generators for error codes, request content types, upload types, redirect query and the permission vocabulary, all into `api.generated/`.
  - `gen:asyncapi` writes `src/types/asyncapi.generated.ts`.
  - `contracts:bundle` builds the contract bundles.
  - `sync:frontend` syncs to the frontend.
- **Testing**
  - `test` chains `test:unit`, `test:cross-cutting`, `test:integration`, `test:contract` and `test:fuzz`. These run through `scripts/testing/run-suite.ts`.
  - Separate Jest configs back `test:replicas`, `test:broker` and `test:storage`.
  - `test:prism` and `test:staged` are additional test runners. `bench` runs k6 in a container.
  - Mutation scripts (`mutation*`) use Stryker helpers in `scripts/mutation/`.
  - Audit scripts (`audit:*`) use knip, jscpd and custom tools.
  - `scaffold:module` and `measure:scaffold` handle module scaffolding.
- **Database and ops**
  - `db:sync`, `db:sync-media`, `db:bootstrap`, `deploy:setup`, `scenario:apply[:reset]`, `job` and `tool`.
  - `compose*` scripts use `${CONTAINER_ENGINE:-podman} compose`, with observability, analytics and docs profiles.
  - `backup:drill`, `dependency:drill`, `deploy:drill` and `k8s:rig` run shell scripts.
  - `docs:dev`, `docs:build` and `docs:preview` run VitePress.
- **Lifecycle hooks**: `postinstall` runs `scripts/regenerate-artifacts.ts --install`. `prepare` runs `husky`.
- **Dependencies**
  - Visible runtime dependencies include the AWS S3 client, CASL (`@casl/ability` and `@casl/mongoose`), OpenTelemetry packages (api, core, OTLP HTTP trace exporter, sdk-node, sdk-trace, resources, semantic conventions, and the express, http, mongoose and redis instrumentations), `altcha-lib`, `amqplib`, `cookie-parser`, `cors` and `disposable-email-domains-js`.
  - `devDependencies` hold the tooling: TypeScript ~6.0.0, ESLint 10, Jest 30, Stryker, Spectral, AsyncAPI, orval, Prism, knip, jscpd, dependency-cruiser, VitePress, husky, commitlint and lint-staged.

## Relationships
- `src/app.ts`, `src/app/*` (error-handling, request-context, routes, security, static-assets, telemetry) and `src/infrastructure/*` (the image adapter, `otel-sdk.ts`, `server-lifecycle.ts`) are modules that import from the declared dependencies. For example, the Express middleware pieces use `cookie-parser` and `cors`, and telemetry uses the `@opentelemetry/*` packages.
- `tests/unit/infrastructure/runtime/otel-sdk.test.ts` runs through the `test:unit` script (Jest with `@swc/jest`, `ts-jest` and `jest-environment-node` available). It covers the OpenTelemetry SDK setup.
- `src/main.ts` is the declared entry point that `dev`, `start` and `debug` launch.

## Notes
- The scripts reference many external files that are not part of this manifest: `scripts/`, `scenarios/`, `docker/`, `k8s/`, `shared/contracts/` and the `.dependency-cruiser*.cjs` configs.
- The default container engine is Podman. Set `CONTAINER_ENGINE` to override it.
- `postinstall` regenerates artifacts on every `npm install`, so installs depend on the `tsx` scripts working.
- The `bench` script takes the script name as the first argument and the target path as the second. It reads `BASE_URL`, `TOKEN`, `VUS` and `DURATION` from the environment.
