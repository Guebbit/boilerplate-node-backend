---
tags:
  - 2brain
  - 2brain/module
  - project/target-repo
type: module
module: src/
files: 21
updated: 2026-12-14T09:39:02.770963+00:00
---

# src/

## Purpose

`src/` holds the application's runtime code: the process entry points, the Express app factory, the registry of enabled domain modules, shared types, low-level domain primitives, and the `admin-key` module, which is the only sign-in in the empty tier. Building the app and deciding to serve it are kept separate. `createApp()` assembles the app, and a separate entry point starts it.

## Key parts

- **App assembly**
  - `app.ts` exports `createApp()`. It installs config, registers every enabled module, mounts middleware and routes, and returns the app with its `boot`/`start`/`stop` lifecycle. Importing it has no side effects.
  - `modules.ts` is the single registry of served modules. It re-exports `./modules.generated` and derives helpers from it. Adding or removing a module means changing a folder under `src/modules/` and running `npm run regenerate`.
- **Entry points**
  - `main.ts` is the default process entry (`npm start`, dev, e2e, the production image CMD). It enforces a strict startup order so OpenTelemetry can patch express, http and the models before they load.
  - `serve.ts` is the one place that calls `start()`. It builds the app, wires process signals and handles graceful shutdown. `main.ts` imports it rather than `./app`.
  - `worker.ts` is the entry for the worker process. It uses the same image as `main.ts` with a different command. It boots the environment, tracing and development doubles, then starts consuming jobs.
- **`domain-primitives/`**
  - `money.ts` is a branded integer `Money` type in minor units, with exact arithmetic and decimal-text conversion.
  - `time.ts` holds the duration constants and zone-aware calendar helpers.
  - `lifecycle.ts` defines a status-transition table through `defineLifecycle`, which validates the table and returns query functions.
- **`types/`**
  - `index.ts` is the `@types` barrel. It re-exports generated API and AsyncAPI types plus hand-written shared types.
  - `auth-context.ts` defines `AuthContext`, `Caller` and `CallerContext`, which keep HTTP and auth code independent of `UserDocument`.
  - `rate-limit-budget.ts` holds the plain-data `RateLimitBudget` shape that modules declare.
  - `same-members.ts` is a compile-time check that two unions have the same members.
  - `server-image.ts` holds server-controlled image fields for write requests.
- **`globals.d.ts`** augments Express's `Request` with the fields middleware attaches (auth context, request id, locale, upload URLs).
- **`modules/admin-key/`** is a module that installs a sign-in using the shared secret `NODE_ADMIN_KEY`.
  - `module.ts` is the manifest entry. When the variable is set, a bearer token equal to it authenticates as the admin. When unset, the module does nothing.
  - `resolver.ts` implements the kernel's `AuthResolver`.
  - `routes.ts` and `openapi.yaml` define a single authenticated read that checks whether a key is accepted.
  - `config.ts` declares the env variable, which is checked at boot.
  - `index.ts` is an empty barrel that only marks the module boundary.
  - `tests/integration/admin-key.test.ts` exercises the module through the mounted app.

## How it connects

- **Kernel:** `admin-key` implements the kernel's `AuthResolver` port and declares itself through the kernel's manifest registry. The kernel refuses to start if two sign-in modules are registered, so a fork that adds `account` must remove `admin-key`.
- **Infrastructure:** `types/rate-limit-budget.ts` exists so `src/infrastructure/http/middlewares/rate-limit` can build limiters from module-declared budgets without importing the kernel. Imports may only go downward into `types`. The infrastructure submodules (config, http, observability, persistence, runtime, adapters) are the areas the entry points and `createApp()` wire together. The documented ordering of tracing and environment setup in `main.ts` and `worker.ts` concerns the observability and config layers.
- **Other modules:** `modules.ts` selects which modules under `src/modules/` are served, including `notes` and `site`. No sibling module imports `admin-key`.
- **Contracts and tooling:** `types/index.ts` re-exports types generated from API and AsyncAPI contracts (`shared/contracts/`, `scripts/contracts/`). `npm run regenerate` produces the module list. `scenarios/` and `tests/support/http.ts` call `createApp()` directly and skip `serve.ts`.
- **`domain-primitives/`:** `time.ts` sits below every architectural tier so `domain/` code can use it without importing heavier modules.

## Where to start

- `src/app.ts` shows how the app is assembled: config, modules, middleware, routes and lifecycle.
- `src/serve.ts`, then `src/main.ts`, show how the app is started and why the startup order matters.

## Connected modules
```mermaid
flowchart LR
    m_src["src/"]
    m_scenarios["scenarios/<br/>29 files"]
    m_scripts["scripts/<br/>40 files"]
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
    m_src_kernel["src/kernel/<br/>15 files"]
    m_src_modules_notes["src/modules/notes/<br/>52 files"]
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
    m_src --- m_src_kernel
    m_src --- m_src_modules_notes
    style m_src stroke-width:3px
```

[[target-repo_ROOT|/ (repository root)]] · [[target-repo_scenarios|scenarios/]] · [[target-repo_scripts|scripts/]] · [[target-repo_scripts_contracts|scripts/contracts/]] · [[target-repo_scripts_docs|scripts/docs/]] · [[target-repo_shared_contracts|shared/contracts/]] · [[target-repo_src_app|src/app/]] · [[target-repo_src_infrastructure|src/infrastructure/]] · [[target-repo_src_infrastructure_adapters|src/infrastructure/adapters/]] · [[target-repo_src_infrastructure_config|src/infrastructure/config/]] · [[target-repo_src_infrastructure_http|src/infrastructure/http/]] · [[target-repo_src_infrastructure_observability|src/infrastructure/observability/]] · [[target-repo_src_infrastructure_persistence|src/infrastructure/persistence/]] · [[target-repo_src_infrastructure_runtime|src/infrastructure/runtime/]] · [[target-repo_src_kernel|src/kernel/]] · … and 2 more

## Files
- `src/app.ts` — Exports `createApp()`, which builds one Express application: it installs config, registers every enabled module, mounts the full middleware stack and routes, and returns the app together with its `boot`/`start`/`stop` lifecycle. Importing the file does nothing. The side effects happen when `createApp()` is called. It does not decide to serve traffic. Per its own comments, a separate entry point is the one place that calls `start()`.
- `src/domain-primitives/lifecycle.ts` — Defines a module's lifecycle as a pure event table: named events, each with the statuses it may start from (`from`), the single status it lands on (`to`), and optionally which actors may trigger it. `defineLifecycle` validates the table and returns a small set of query functions. The table stays TypeScript. Per the file's doc comment, only the status enum and the `actions` flags go into the contract. The event-based shape follows Solidus/Symfony Workflow and maps one-to-one onto AIP-216's one-verb-per-transition.
- `src/domain-primitives/money.ts` — Defines `Money`, a branded integer type holding an amount in a currency's minor units, along with the helpers that convert it to and from decimal text and do exact arithmetic on it. Amounts are published as decimal strings at the currency's places, while all arithmetic between those boundaries runs on integers, so totals stay exact and order-independent. `Money` is a compile-time brand only. It is a plain number at runtime.
- `src/domain-primitives/time.ts` — The single place where durations (minute, hour, day) are spelled in milliseconds and seconds, plus a small set of zone-aware calendar helpers. It sits below every architectural tier so that `domain/` code can use these without importing a heavier module. Retention windows, cooldowns and TTLs are written in terms of the constants (e.g. `7 * DAY_MS`, `days * DAY_SECONDS`).
- `src/globals.d.ts` — Ambient type augmentation for Express. It extends the `Request` interface in `express-serve-static-core` with the optional fields that middleware attaches (auth context, request id, locale, upload URLs, and so on). Every handler sees these fields without importing anything at the call site.
- `src/main.ts` — The default process entry point: one process runs one app. It is what `npm start`, `npm run dev`, `e2e:serve`, `debug`, `dev:docker` and the production image's CMD run. Its main job is to enforce a strict startup order so that OpenTelemetry can patch express, http and the models before they load.
- `src/modules.ts` — The single registry of which domain modules this build serves. It re-exports the generated module list from `./modules.generated` and derives two helpers from it. Nothing in the file names a module. Adding or removing one means adding or deleting a folder under `src/modules/` and running `npm run regenerate`.
- `src/modules/admin-key/config.ts` — Declares the environment variables the `admin-key` module reads, in one typed place that is checked at boot. The module has a single shared admin key, `NODE_ADMIN_KEY`.
- `src/modules/admin-key/index.ts` — Public barrel file for the `admin-key` module. It exports nothing (`export {}`), and its doc comment says no sibling module imports `admin-key`; the module only installs a sign-in. The file exists to mark the module boundary and to make the file a valid ES module.
- `src/modules/admin-key/module.ts` — Manifest entry for the `admin-key` module, the "empty tier's" only sign-in. When `NODE_ADMIN_KEY` is set, a bearer token equal to it is treated as the admin. When unset, the module does nothing. A fork that adds a real sign-in module (`account`) must remove this one, or the kernel refuses to start with two.
- `src/modules/admin-key/openapi.yaml` — OpenAPI 3.1.0 contract for the `admin-key` module (version `0.1.0`). It describes the module's single endpoint, which checks whether a bearer token matches the deployment's shared admin key. The key is the empty tier's only sign-in.
- `src/modules/admin-key/resolver.ts` — Implements the kernel's `AuthResolver` for the admin-key module. Authentication uses one shared secret instead of accounts. A bearer token equal to `NODE_ADMIN_KEY` authenticates as the deployment's admin. Nothing else authenticates: no cookie, no refresh, no sign-out.
- `src/modules/admin-key/routes.ts` — Defines the Express route table for the `admin-key` module. It exposes a single authenticated read so a client can check whether the server accepts a given key, without touching any other module's data.
- `src/modules/admin-key/tests/integration/admin-key.test.ts` — Integration tests for the `admin-key` module, exercised through the mounted app. They verify that the shared admin key signs a caller in and nothing else does, that the key is a boot-checked secret, and that a second sign-in module cannot be registered beside it. The file runs on the empty tier, where `admin-key` is the only sign-in module.
- `src/serve.ts` — Executable entry point (`#!/usr/bin/env node`) that builds the app with `createApp()`, wires it to process signals, and starts it. It is the one place that actually calls `start()`. `main.ts` imports this file rather than `./app` directly, so the app is built, listening, and shut down gracefully on a signal. It is deliberately thin: `createApp` carries no opinion on whether the process should serve traffic, so callers that only need the app built (`tests/support/http.ts`, `scenarios/apply.ts`) skip this file.
- `src/types/auth-context.ts` — Defines the types describing who is making a request. They are `AuthContext` (the resolved caller), `Caller` (what an authorization rule may safely read), and `CallerContext` (what a service reads about the request that carried the caller). The file decouples HTTP and auth flow from Mongoose document internals. Controllers, middleware and the `@kernel` resolver port depend on these types and never on `UserDocument`.
- `src/types/index.ts` — The public type barrel for the project. It re-exports generated API models, generated AsyncAPI types, and a set of hand-written shared types, so consumers import from one path (`@types`) no matter where a type is defined.
- `src/types/rate-limit-budget.ts` — Defines `RateLimitBudget`, the plain-data description of one rate-limit budget. Modules declare these on their manifest (`AppModule.rateLimits` in `@kernel/registry`), and `buildRateLimiter` (`@infrastructure/http/middlewares/rate-limit`) turns each one into Express middleware. It lives in `src/types/` because infrastructure must build limiters from this shape but may not import kernel. Imports may only go downward into `types`, which is erased at compile time.
- `src/types/same-members.ts` — Provides a single, shared compile-time check that two union types name exactly the same members. It exists so that pairs that must not drift apart (for example, a list the app tier owns and the contract's enum of the same values) fail `tsc` when a member is added to only one side.
- `src/types/server-image.ts` — Defines the types for the image portion of a write request as the server decides it, not as a client's body states it. Only the upload pipeline may set the image-related fields, so this file replaces a request type's client-supplied image fields with server-controlled ones.
- `src/worker.ts` — Entry point for the worker process, run by `npm run dev:worker`, the `worker` compose service and the `worker` Deployment. It uses the same image as `main.ts` with a different command. It boots the environment, tracing and development doubles in a fixed order, then builds the worker, registers signal handlers and starts consuming jobs.

---
[[target-repo_INDEX|← target-repo index]]
