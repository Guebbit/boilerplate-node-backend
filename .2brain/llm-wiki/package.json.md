---
source: package.json
source_sha256: b1e7221c0e9cd7e08956873dac8cfd0b45db6546710949bf216404214ed1cbc3
context_sha256: c724e5260430ab51686a666dbb4b0835436b3b1ce22c100f89f83393b715b01c
generated_at: 2026-12-29T05:49:48.739250+00:00
model: claude-code:claude-sonnet-5-5
---

# package.json

## Purpose
Manifest for `boilerplate-node-api-mongodb-mongoose` (v2.0.0, AGPL-3.0-or-later). It declares the entry point (`src/main.ts`), a large set of npm scripts that drive development, testing, contract generation, quality gates, ops and docs, and the dependency lists for the TypeScript/Express/MongoDB API with OpenTelemetry.

## Key elements
- **Entry/runtime**: `main` is `src/main.ts`. TypeScript runs directly through `tsx`. `start` uses `node --import tsx src/main.ts`.
- **Dev scripts**: `dev` (tsx watch), `dev:docker` (nodemon with legacy watch), `dev:worker`, `dev:worker:heavy` (sets `NODE_WORKER_ROLE=heavy` and `NODE_WORKER_PORT=3011`), `dev:worker:docker`, `debug` (`--inspect-brk`), and `host`. `host` is a `cross-env` wrapper that points the DB and Redis at 127.0.0.1 before running another npm script.
- **E2E/demo**: `e2e:serve`, `e2e:live`, `e2e:worker`, `e2e:worker:heavy` (all set `NODE_E2E_RUN=1`), and `demo`.
- **Static checks**: `ts-check`, `lint`, `lint:fix`, `prettier:check`, `prettier:fix`, `lint:openapi*` (Spectral), and `lint:asyncapi*`.
- **Contracts and generation**:
  - `contracts:bundle`, `regenerate`, and `check:contracts` (includes an AsyncAPI breaking-change check).
  - `gen:api` runs orval, then generates error codes, request content types, upload types, redirect query, and the permission vocabulary into `api.generated/`.
  - `gen:asyncapi` writes `src/types/asyncapi.generated.ts`.
  - `check:generated`.
- **Consistency gates**: `check:pairing`, `check:docs-links`, `check:architecture` (dependency-cruiser over `src`, `tests`, `src/modules`, and the bundle script), `check:workflows`, `check:expiry`, `check:unpushed`. `verify:consistency` chains them with `check:contracts`.
- **Aggregates**: `complete`, `complete:static`, `complete:static:gates`, `complete:fix`, `complete:manual`, `complete:light:fix`, `complete:light:gates`.
- **Tests**: `test` runs unit, cross-cutting, integration, contract and fuzz through `scripts/testing/run-suite.ts`. Other scripts cover cookie-session contract and journey runs, `test:staged`, `test:prism`, and the separate Jest configs for replicas, broker and storage. Related scripts are `mutation*` (Stryker), `audit:*` (knip, jscpd, shallow/test-honesty), and `bench` (k6 in a container).
- **Data/ops**: `db:sync`, `db:sync-media`, `db:bootstrap`, `scenario:apply[:reset]`, `deploy:setup`, `job`, `tool`, `setup`, `scaffold:module`, `sync:frontend`.
- **Infra**: `compose*` (podman by default, or `CONTAINER_ENGINE`), `backup:drill`, `dependency:drill`, `deploy:drill`, `k8s:rig`, and `docs:*` (VitePress).
- **Lifecycle hooks**: `postinstall` runs `scripts/regenerate-artifacts.ts --install`. `prepare` runs `husky`.
- **devDependencies**: ESLint 10 with several plugins, Jest 30 with SWC and ts-jest, Stryker, Spectral, Redocly, AsyncAPI tooling, orval, dependency-cruiser, knip, jscpd, Prism, VitePress, `mongodb-memory-server`, `fast-check`, supertest, commitlint, husky, lint-staged, and TypeScript `~6.0.0`.
- **dependencies** (visible portion): `@aws-sdk/client-s3`, `@casl/ability`, `@casl/mongoose`, `@guebbit/js-toolkit`, and several `@opentelemetry/*` packages (API, core, OTLP HTTP trace exporter, sdk-node, resources, and Express/HTTP/Mongoose/Redis instrumentations).

## Relationships
The listed neighbors are source files that import the packages declared here. These include the app wiring (`src/app.ts` and `src/app/*`), the runtime modules `src/infrastructure/runtime/otel-sdk.ts` and `server-lifecycle.ts`, `src/infrastructure/adapters/image.ts`, `src/modules/account/session/device-label.ts`, and the unit test `tests/unit/infrastructure/runtime/otel-sdk.test.ts`. The OpenTelemetry dependencies match the telemetry and `otel-sdk` files. I can't tell which package each neighbor imports from the visible content.

## Notes
- `postinstall` regenerates artifacts on every install, and `prepare` installs the husky git hooks.
- `host` and the `compose*` scripts depend on environment variables (`NODE_DB_URI`, `NODE_MONGODB_HOST`, `NODE_REDIS_URL`, `NODE_REDIS_HOST`, `CONTAINER_ENGINE`).
- `bench` and `compose` assume a container engine, with podman as the default.
- `gen:api` begins with `rm -rf ./api.generated`, so it wipes that directory before regenerating it.
- `lint` uses `--max-warnings 0`, so any warning fails it.
