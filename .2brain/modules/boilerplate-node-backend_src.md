---
tags:
  - 2brain
  - 2brain/module
  - project/boilerplate-node-backend
type: module
module: src/
files: 21
updated: 2026-12-24T23:48:19.276232+00:00
---

# src/

## Purpose

`src/` is the server's application root. It holds the process entry points (web and worker), the Express app factory, the registry of which domain modules this build serves, a few dependency-free domain primitives, and shared types. Most behavior lives in the sub-modules it connects to (`kernel`, `infrastructure`, `modules/*`). This level wires them together and starts the process.

## Key parts

- **Entry points**
  - `main.ts` is the default process entry (`npm start`, `dev`, the production image CMD). It enforces a strict startup order so OpenTelemetry can patch express, http and the models before they load.
  - `serve.ts` is the executable that builds the app with `createApp()`, wires signal handling and calls `start()`. It is the only place that calls `start()`.
  - `worker.ts` is the worker-process entry. It uses the same image as `main.ts` with a different command. It boots tracing and the development doubles, builds the worker and starts consuming jobs.
- **App assembly**
  - `app.ts` exports `createApp()`. It installs config, registers every enabled module, mounts the middleware stack and routes, and returns the app with its `boot`/`start`/`stop` lifecycle. Importing it has no side effects, and it does not start serving. Tests and scenarios call it directly without `serve.ts`.
  - `modules.ts` is the single registry of served modules. It re-exports the generated `./modules.generated` list and derives helpers from it. Adding or removing a module means adding or deleting a folder under `src/modules/` and running `npm run regenerate`.
- **`modules/admin-key/`** is a small, complete example of a module. It has a manifest (`module.ts`), env config (`config.ts`), an `AuthResolver` (`resolver.ts`), routes, an OpenAPI contract and integration tests.
  - When `NODE_ADMIN_KEY` is set, a bearer token equal to it authenticates as the admin. When it is unset, the module does nothing.
  - It is the "empty tier's" only sign-in. The kernel refuses to start with two sign-in modules.
- **`domain-primitives/`** holds pure helpers that sit below every architectural tier:
  - `money.ts` keeps `Money` as integer minor units, with exponents from a pinned ISO 4217 table.
  - `time.ts` defines the duration constants and zone-aware calendar helpers.
  - `lifecycle.ts` is a validated event-table definition of module status transitions, with query functions.
- **`types/`** is the shared type barrel (`@types`).
  - It re-exports generated API and AsyncAPI types plus hand-written ones: `AuthContext`/`Caller`/`CallerContext`, `RateLimitBudget`, the server-controlled image types and the `same-members` compile-time check.
  - Per its own comment, it sits low so that infrastructure can use these shapes without importing kernel.
- `globals.d.ts` is the ambient Express `Request` augmentation. It adds auth context, request id, locale, upload info and raw body.

## How it connects

- **`src/kernel/`**: modules register against the kernel registry and implement its ports, such as `AuthResolver`. `app.ts` builds on this, and the kernel enforces the single sign-in rule.
- **`src/infrastructure/`** (`http`, `config`, `observability`, `persistence`, `runtime`, `adapters`): supplies the middleware, config, tracing, models and runtime pieces that `app.ts`, `main.ts` and `worker.ts` assemble. Infrastructure may not import kernel, so the shapes it needs (for example `RateLimitBudget`) live in `src/types/`.
- **`src/modules/*`** (`notes`, `site`, `admin-key`): the domain modules the registry lists. Each is a folder, and `modules.ts` names none of them.
- **`shared/contracts/`, `scripts/contracts/`, `scripts/`**: the generated API and AsyncAPI types re-exported from `types/` come from the contracts. Module OpenAPI files such as `admin-key/openapi.yaml` feed the same pipeline. The `npm run regenerate` step belongs to this tooling.
- **`scenarios/`**: calls `createApp()` without starting a server.
- **`k8s/`**: the `worker` Deployment and the app image run the entry points in this module.

## Where to start

- `src/app.ts`: shows how the whole server is assembled and what `createApp()` returns.
- `src/main.ts`, then `src/serve.ts`: show the startup order and where serving begins. For a concrete module, read `src/modules/admin-key/module.ts`.

## Connected modules
```mermaid
flowchart LR
    m_src["src/"]
    m_docs_understand["docs/understand/<br/>58 files"]
    m_k8s["k8s/<br/>24 files"]
    m_scenarios["scenarios/<br/>29 files"]
    m_scripts["scripts/<br/>50 files"]
    m_scripts_contracts["scripts/contracts/<br/>45 files"]
    m_scripts_docs["scripts/docs/<br/>19 files"]
    m_shared_contracts["shared/contracts/<br/>10 files"]
    m_src_app["src/app/<br/>16 files"]
    m_src_infrastructure["src/infrastructure/<br/>22 files"]
    m_src_infrastructure_adapters["src/infrastructure/adapters/<br/>36 files"]
    m_src_infrastructure_config["src/infrastructure/config/<br/>20 files"]
    m_src_infrastructure_http["src/infrastructure/http/<br/>33 files"]
    m_src_infrastructure_observability["src/infrastructure/observability/<br/>20 files"]
    m_src_infrastructure_persistence["src/infrastructure/persistence/<br/>19 files"]
    m_src_infrastructure_runtime["src/infrastructure/runtime/<br/>12 files"]
    m_src --- m_docs_understand
    m_src --- m_k8s
    m_src --- m_scenarios
    m_src --- m_scripts
    m_src --- m_scripts_contracts
    m_src --- m_scripts_docs
    m_src --- m_shared_contracts
    m_src --- m_src_app
    m_src --- m_src_infrastructure
    m_src --- m_src_infrastructure_adapters
    m_src --- m_src_infrastructure_config
    m_src --- m_src_infrastructure_http
    m_src --- m_src_infrastructure_observability
    m_src --- m_src_infrastructure_persistence
    m_src --- m_src_infrastructure_runtime
    style m_src stroke-width:3px
```

[[boilerplate-node-backend_ROOT|/ (repository root)]] · [[boilerplate-node-backend_docs_understand|docs/understand/]] · [[boilerplate-node-backend_k8s|k8s/]] · [[boilerplate-node-backend_scenarios|scenarios/]] · [[boilerplate-node-backend_scripts|scripts/]] · [[boilerplate-node-backend_scripts_contracts|scripts/contracts/]] · [[boilerplate-node-backend_scripts_docs|scripts/docs/]] · [[boilerplate-node-backend_shared_contracts|shared/contracts/]] · [[boilerplate-node-backend_src_app|src/app/]] · [[boilerplate-node-backend_src_infrastructure|src/infrastructure/]] · [[boilerplate-node-backend_src_infrastructure_adapters|src/infrastructure/adapters/]] · [[boilerplate-node-backend_src_infrastructure_config|src/infrastructure/config/]] · [[boilerplate-node-backend_src_infrastructure_http|src/infrastructure/http/]] · [[boilerplate-node-backend_src_infrastructure_observability|src/infrastructure/observability/]] · [[boilerplate-node-backend_src_infrastructure_persistence|src/infrastructure/persistence/]] · … and 4 more

## Files
- `src/app.ts` — Exports `createApp()`, which builds one Express application: it installs config, registers every enabled module, mounts the full middleware stack and routes, and returns the app together with its `boot`/`start`/`stop` lifecycle. Importing the file does nothing. The side effects happen when `createApp()` is called. It does not decide to serve traffic. Per its own comments, a separate entry point is the one place that calls `start()`.
- `src/domain-primitives/lifecycle.ts` — Defines a module's lifecycle as a pure event table: named events, each with the statuses it may start from (`from`), the single status it lands on (`to`), and optionally which actors may trigger it. `defineLifecycle` validates the table and returns a small set of query functions. The table stays TypeScript. Per the file's doc comment, only the status enum and the `actions` flags go into the contract. The event-based shape follows Solidus/Symfony Workflow and maps one-to-one onto AIP-216's one-verb-per-transition.
- `src/domain-primitives/money.ts` — Defines `Money`, an amount held as a whole number of minor units, and the helpers around it. The contract publishes decimal strings at the currency's places, and arithmetic in between runs on integers, so totals stay exact and order-independent. Minor-unit exponents come from a pinned ISO 4217 table, not from the runtime's `Intl`/CLDR data.
- `src/domain-primitives/time.ts` — The single place where durations (minute, hour, day) are spelled in milliseconds and seconds, plus a small set of zone-aware calendar helpers. It sits below every architectural tier so that `domain/` code can use these without importing a heavier module. Retention windows, cooldowns and TTLs are written in terms of the constants (e.g. `7 * DAY_MS`, `days * DAY_SECONDS`).
- `src/globals.d.ts` — Ambient type augmentation for Express. It adds optional fields to `Request` in `express-serve-static-core`, so handlers can see what middleware attaches (auth context, request id, locale, uploaded-image info, raw body) without importing anything at each call site.
- `src/main.ts` — The default process entry point: one process runs one app. It is what `npm start`, `npm run dev`, `e2e:serve`, `debug`, `dev:docker` and the production image's CMD run. Its main job is to enforce a strict startup order so that OpenTelemetry can patch express, http and the models before they load.
- `src/modules.ts` — The single registry of which domain modules this build serves. It re-exports the generated module list from `./modules.generated` and derives two helpers from it. Nothing in the file names a module. Adding or removing one means adding or deleting a folder under `src/modules/` and running `npm run regenerate`.
- `src/modules/admin-key/config.ts` — Declares the environment variables the `admin-key` module reads, in one typed place that is checked at boot. The module has a single shared admin key, `NODE_ADMIN_KEY`.
- `src/modules/admin-key/index.ts` — Public barrel file for the `admin-key` module. It exports nothing (`export {}`), and its doc comment says no sibling module imports `admin-key`; the module only installs a sign-in. The file exists to mark the module boundary and to make the file a valid ES module.
- `src/modules/admin-key/module.ts` — Manifest entry for the `admin-key` module, the empty tier's only sign-in. When `NODE_ADMIN_KEY` is set, a bearer token equal to it authenticates as the admin. When it is unset, the module does nothing. A fork that adds a real sign-in module (`account`) must remove this one, or the kernel refuses to start with two.
- `src/modules/admin-key/openapi.yaml` — OpenAPI 3.1.0 contract (version `0.1.0`) for the `admin-key` module. It describes the "empty tier's" only sign-in: a single shared admin key sent as a bearer token. The one route reports whether the server accepts the key it is given.
- `src/modules/admin-key/resolver.ts` — Implements the kernel's `AuthResolver` for the admin-key module. Authentication uses one shared secret instead of accounts. A bearer token equal to `NODE_ADMIN_KEY` authenticates as the deployment's admin. Nothing else authenticates: no cookie, no refresh, no sign-out.
- `src/modules/admin-key/routes.ts` — Defines the Express route table for the `admin-key` module. It exposes a single authenticated read so a client can check whether the server accepts a given key, without touching any other module's data.
- `src/modules/admin-key/tests/integration/admin-key.test.ts` — Integration tests for the `admin-key` module, run through the mounted app. They check that the shared admin key signs in and nothing else does. They also check that the key is a boot-checked secret, and that a second sign-in module can't be registered beside `admin-key`. The tests run on the "empty tier", where `admin-key` is the only sign-in module.
- `src/serve.ts` — Executable entry point (`#!/usr/bin/env node`) that builds the app with `createApp()`, wires it to process signals, and starts it. It is the one place that actually calls `start()`. `main.ts` imports this file rather than `./app` directly, so the app is built, listening, and shut down gracefully on a signal. It is deliberately thin: `createApp` carries no opinion on whether the process should serve traffic, so callers that only need the app built (`tests/support/http.ts`, `scenarios/apply.ts`) skip this file.
- `src/types/auth-context.ts` — Defines the types for who is making a request. `AuthContext` is the resolved caller, `Caller` is what an authorization rule may safely read about them, and `CallerContext` is what a service reads about the request that carried them. This decouples controllers, middleware and the `@kernel` resolver port from Mongoose `UserDocument` internals. Builders such as `callerContextOf` and `tenantCallerContextOf` live in `src/infrastructure/http/request.ts`, because that is HTTP work and not a type.
- `src/types/index.ts` — The public type barrel for the codebase. It re-exports generated API models, generated AsyncAPI types, and several hand-written type modules. Consumers can import from one path (`@types`) without knowing which source a type comes from.
- `src/types/rate-limit-budget.ts` — Defines `RateLimitBudget`, the plain-data description of one rate-limit budget. Modules declare these on their manifest (`AppModule.rateLimits` in `@kernel/registry`), and `buildRateLimiter` (`@infrastructure/http/middlewares/rate-limit`) turns each one into Express middleware. It lives in `src/types/` because infrastructure must build limiters from this shape but may not import kernel. Imports may only go downward into `types`, which is erased at compile time.
- `src/types/same-members.ts` — Provides a single, shared compile-time check that two union types name exactly the same members. It exists so that pairs that must not drift apart (for example, a list the app tier owns and the contract's enum of the same values) fail `tsc` when a member is added to only one side.
- `src/types/server-image.ts` — Defines the types for the image portion of a write request as the server decides it, not as a client's body states it. Only the upload pipeline may set the image-related fields, so this file replaces a request type's client-supplied image fields with server-controlled ones.
- `src/worker.ts` — Entry point for the worker process. It is what `npm run dev:worker`, the `worker` compose service and the `worker` Deployment run. It uses the same image as `main.ts` with a different command. It boots tracing and the development doubles, builds the worker, registers signal handlers and starts consuming jobs.

---
[[boilerplate-node-backend_INDEX|← boilerplate-node-backend index]]
