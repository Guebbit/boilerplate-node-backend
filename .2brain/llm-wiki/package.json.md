---
source: package.json
generated_at: 2026-12-19T06:00:47.037978+00:00
model: claude-code:claude-sonnet-5-5
---

# package.json

## Purpose

The npm manifest for `boilerplate-node-api-mongodb-mongoose` (v3.0.0, AGPL-3.0-or-later). It declares the entry point (`src/main.ts`), a large catalogue of npm scripts that drive development, testing, contract and architecture checks, code generation, database tooling and deployment drills, and the dependency sets for a TypeScript Node API built on Express, MongoDB/Mongoose, Redis and OpenTelemetry.

## Key elements

- **Entry point**: `main` is `src/main.ts`. The code runs through `tsx` (`start` is `node --import tsx src/main.ts`) rather than a compiled build.
- **Run and dev scripts**:
  - `dev`, `dev:docker`, `dev:worker`, `dev:worker:heavy` and `dev:worker:docker` run the API and the worker (`src/worker.ts`), including a "heavy" worker role on port 3011.
  - `debug` runs with `--inspect-brk`.
  - `host` overrides DB and Redis environment variables to point at 127.0.0.1.
- **E2E and demo scripts**: `e2e:serve`, `e2e:live`, `e2e:worker` and `e2e:worker:heavy` set `NODE_E2E_RUN=1`. `demo` runs `scenarios/run-server.ts`.
- **Quality gates**:
  - `lint` runs ESLint with `--max-warnings 0`. `prettier:check` and `ts-check` cover formatting and type checking.
  - `lint:openapi*` and `lint:asyncapi*` run Spectral and custom validators against the OpenAPI and AsyncAPI specs.
  - `check:*` scripts cover contracts, spec pairing, docs links, architecture (dependency-cruiser), workflows, expiry and unpushed work. `verify:consistency` chains them.
- **Codegen**: `regenerate`, `gen:api` (Orval plus several generators, writing to `api.generated/`), `gen:asyncapi` (generates AsyncAPI types into a `.generated.ts` file under `src/types/`), `gen:permission-vocabulary`, `contracts:bundle` and `sync:frontend`.
- **Tests**:
  - `test` chains the unit, cross-cutting, integration, contract and fuzz suites, each run via `scripts/testing/run-suite.ts`.
  - Cookie-session variants set `NODE_SESSION_MODE=cookie`.
  - Extra Jest configs cover replicas, broker and storage.
  - `test:prism` runs a Prism smoke test.
  - Mutation testing (Stryker) is split into `mutation`, `mutation:full`, `mutation:check` and `mutation:pull`.
- **Audits**: `audit:*` scripts cover shallow modules, unused code (knip), duplicates (jscpd), clean checks, tier parity and test-honesty candidates.
- **Ops and data**: `db:sync`, `db:sync-media`, `db:bootstrap`, `deploy:setup`, `scenario:apply`, `job`, `tool` and `scaffold:module`. Compose wrappers use `${CONTAINER_ENGINE:-podman}`. Drill scripts (`backup:drill`, `dependency:drill`, `deploy:drill`, `k8s:rig`) run shell scripts. `bench` runs k6 in a container.
- **Aggregates**: `complete`, `complete:static`, `complete:fix`, `complete:light:*` and `complete:manual` combine the lint, check and test gates.
- **Docs**: `docs:dev`, `docs:build` and `docs:preview` use VitePress.
- **Lifecycle hooks**: `postinstall` runs `scripts/regenerate-artifacts.ts --install`. `prepare` runs `husky`.
- **Dependencies**: the visible runtime dependencies include `@aws-sdk/client-s3`, `@casl/ability`, `@casl/mongoose`, `@guebbit/js-toolkit` and a set of OpenTelemetry packages (API, core, OTLP HTTP trace exporter, SDK, resources, and Express, HTTP, Mongoose and Redis instrumentations). The list is cut off in the provided content.
- **devDependencies**: Jest 30, `ts-jest`, SWC, Stryker, ESLint 10 with several plugins, Prettier, TypeScript ~6.0, Orval, AsyncAPI tooling, Spectral, Redocly, Prism, dependency-cruiser, knip, jscpd, commitlint, husky, lint-staged, `mongodb-memory-server`, supertest and VitePress.

## Relationships

The listed neighbors (`src/app.ts`, `src/app/*`, `src/infrastructure/runtime/otel-sdk.ts`, `server-lifecycle.ts`, `src/infrastructure/adapters/image.ts` and others) are not referenced by path in the visible manifest. They relate through the packages declared here:

- The OpenTelemetry packages, plus the `otel-sdk.test.ts` unit test under Jest, match the telemetry and runtime files (`src/app/telemetry.ts`, `src/infrastructure/runtime/otel-sdk.ts`).
- Express and its type packages match the `src/app/*` files and `src/app.ts`.
- `scenarios/support/demo.ts` falls under the `scenarios/` directory used by the `demo`, `e2e:live` and `scenario:apply` scripts.
- The unit test is run through `test:unit`.

## Notes

- The manifest has no `"type"` field and no compile step. TypeScript is executed directly with `tsx`, and `tsc` is used only for `--noEmit` type checking.
- `postinstall` regenerates artifacts on every install, and `prepare` installs husky hooks.
- `host` uses `cross-env` to blank `NODE_DB_URI` and `NODE_REDIS_URL` and to set the Mongo and Redis hosts to 127.0.0.1, then forwards to `npm run`. For example, `npm run host dev` runs the API against local services.
- Container commands default to Podman and can be switched with `CONTAINER_ENGINE`.
- `typescript` is pinned to `~6.0.0` and `@stoplight/spectral-rulesets` to an exact `1.22.7`. The other visible dependencies use caret ranges.
