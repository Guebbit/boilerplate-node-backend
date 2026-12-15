---
source: package.json
source_sha256: 3c151562ba4a48096a0290c3bc36c0854b50a641ebfd020921ef9fe4c33ed665
context_sha256: 5d6eaf62477a423c9a5033474bc2e3be0c6bf6452291de8469a81dea4eac2aca
generated_at: 2026-12-14T09:49:28.183901+00:00
model: claude-code:claude-sonnet-5-5
---

# package.json

## Purpose
Manifest for `boilerplate-node-api-mongodb-mongoose` (v3.0.0, AGPL-3.0-or-later). It declares the entry point (`src/main.ts`), the dependency set, and a large catalog of npm scripts that drive development, testing, contract validation, code generation, database tooling, container orchestration, and the aggregate "complete" quality gates.

## Key elements
- **Entry points**: `main` is `src/main.ts`. `start` runs it via `node --import tsx`. `dev` uses `tsx watch`. `dev:docker` uses `nodemon --legacy-watch`. There is also a separate worker process (`src/worker.ts`) with `dev:worker`, `dev:worker:heavy` (`NODE_WORKER_ROLE=heavy`, port 3011) and `dev:worker:docker`.
- **E2E / demo**: `e2e:serve`, `e2e:live`, `e2e:worker`, `e2e:worker:heavy` set `NODE_E2E_RUN=1`. `demo` runs `scenarios/run-server.ts`.
- **Host helper**: `host` runs another npm script with DB and Redis env overrides pointing to `127.0.0.1`.
- **Static checks**:
  - `ts-check` runs `tsc --noEmit`.
  - `lint` and `lint:fix` run ESLint with zero warnings allowed.
  - `prettier:check` and `prettier:fix` run Prettier.
  - `lint:openapi*` and `lint:asyncapi*` run Spectral or a custom validator against `openapi.yaml`, `asyncapi*.yaml`, per-module specs and `shared/contracts` rulesets.
  - `check` runs artifact freshness, AsyncAPI breaking-change, spec-identity and doc-reference checks, plus three dependency-cruiser passes (`src`+`tests`, `src/modules`, and the bundle-build bootstrap).
- **Generation**: `regenerate`, `check:generated`, `contracts:bundle`, `gen:api` (Orval plus generated error codes, request content types, upload types, redirect query and permission vocabulary into `api.generated/`), `gen:asyncapi` (writes a generated AsyncAPI types file under `src/types/`), `sync:frontend`.
- **Testing**: `test` chains unit, cross-cutting, integration, contract and fuzz suites, all run through `scripts/testing/run-suite.ts`. Variants include cookie session mode (`NODE_SESSION_MODE=cookie`), staged tests, random order, Prism smoke, replicas, broker and storage (each with its own jest config), and unit reports. `bench` runs k6 in a container.
- **Mutation and audit**: `mutation`, `mutation:full`, `mutation:check` and `mutation:pull` (Stryker-based scripts). `audit:*` covers shallow candidates, knip, jscpd, check-clean, tier parity and test-honesty candidates.
- **Database / ops**: `db:sync`, `db:sync-media`, `db:bootstrap`, `scenario:apply[:reset]`, `deploy:setup`, `job`, `tool`, `setup`, `scaffold:module`, `measure:scaffold`.
- **Containers / docs**: `compose*` scripts (podman by default via `CONTAINER_ENGINE`), drill scripts (`backup:drill`, `dependency:drill`, `deploy:drill`), `k8s:rig`, and VitePress `docs:*`.
- **Aggregate gates**: `complete:static`, `complete:static:gates`, `complete`, `complete:fix`, `complete:manual`, `complete:light:fix`, `complete:light:gates`.
- **Lifecycle hooks**: `postinstall` runs `scripts/regenerate-artifacts.ts --install`. `prepare` runs `husky`.
- **Dependencies** (visible portion):
  - Runtime: `express` 5, `helmet`, `cors`, `cookie-parser`, `express-rate-limit`, `ejs`, `i18next`, `dotenv`, `amqplib`, `@aws-sdk/client-s3`, `@casl/ability` and `@casl/mongoose`, `altcha-lib`, `bowser`, `disposable-email-domains-js`, `@guebbit/js-toolkit`.
  - OpenTelemetry: `api`, `core`, `sdk-node`, `resources`, `sdk-trace`, `semantic-conventions`, the OTLP HTTP trace exporter, and instrumentations for express, http, mongoose and redis.
  - Dev: TypeScript ~6.0, Jest 30 (`ts-jest`, `@swc/jest`), ESLint 10 with plugins, Prettier, Orval, AsyncAPI tooling, Spectral, Prism, Stryker, dependency-cruiser, knip, jscpd, husky, commitlint, lint-staged, VitePress, `mongodb-memory-server`, `supertest`, `fast-check`.

## Relationships
- `src/app.ts`, `src/app/*` (routes, security, error-handling, request-context, static-assets, telemetry) and `src/infrastructure/*` are consumers of the declared runtime dependencies. Examples are express, helmet, cors, cookie-parser, rate limiting and ejs for the HTTP layer, and the `@opentelemetry/*` packages for `telemetry.ts`, `otel-sdk.ts` and `tests/unit/infrastructure/runtime/otel-sdk.test.ts`.
- `src/infrastructure/runtime/server-lifecycle.ts` is part of the runtime started by the `dev`, `start` and `e2e:*` scripts.
- `src/modules/account/session/device-label.ts` likely uses `bowser` for user-agent parsing, and `src/infrastructure/adapters/image.ts` likely relies on a declared image dependency. Neither mapping is confirmed by the visible content.
- `scenarios/support/demo.ts` belongs to the scenario tooling invoked by `demo`, `e2e:live`, `scenario:apply` and `scenario:apply:reset`.

## Notes
- `postinstall` regenerates artifacts, so `npm install` runs project code. `check` and `check:generated` enforce that generated files stay fresh.
- Scripts run TypeScript directly through `tsx`, with no build step visible.
- `host` is a wrapper meant to be followed by a script name, e.g. `npm run host dev`.
- `bench` and `compose` default to podman. Set `CONTAINER_ENGINE` to switch engines.
- `@stoplight/spectral-rulesets` is pinned to an exact version (`1.22.7`), while most other dependencies use caret ranges.
