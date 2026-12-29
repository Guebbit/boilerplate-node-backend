---
tags:
  - 2brain
  - 2brain/module
  - project/boilerplate-node-backend
type: module
module: src/
files: 10
updated: 2026-12-29T05:31:42.242591+00:00
---

# src/

## Purpose

`src/` is the application's top level. It holds the process entry points (the API server and the worker), the function that builds the Express app, the registry of enabled domain modules, and a few dependency-free primitives (money, time, lifecycle tables) that every tier can use. The domain modules, infrastructure and kernel code sit in subdirectories.

## Key parts

- **Entry points**
  - `main.ts` is the default process entry: `npm start`, `npm run dev` and the production image's CMD run it. It fixes the startup order so that environment loading, Mongoose defaults and OpenTelemetry tracing are in place before the server loads.
  - `serve.ts` is the executable that builds the app with `createApp()`, wires it to process signals and calls `start()`. `main.ts` imports it.
  - `worker.ts` is the worker process entry. It uses the same image as `main.ts` with a different command. It bootstraps the environment, tracing and development doubles, then builds the worker, registers signal handlers and starts consuming.
- **App construction**
  - `app.ts` exports `createApp()`. It registers the enabled modules, mounts the middleware stack and routes, and returns a start/stop lifecycle. Importing it does not serve traffic. Tests use `.app` alone, and `scenarios/apply.ts` calls `boot()` without `start()`.
  - `modules.ts` is the single registry of modules this build serves. The list comes from `./modules.generated`. To add or remove a module, add or delete a folder under `src/modules/` and run `npm run regenerate`.
- **Domain primitives** (`domain-primitives/`)
  - `money.ts` defines `Money`, a branded integer in minor units. All arithmetic between boundaries is done in integers, and `toDecimalString` is the way back out to text.
  - `time.ts` holds the duration constants (`DAY_MS`, `DAY_SECONDS` and so on) and zone-aware calendar helpers. It sits below every architectural tier so `domain/` code can import it.
  - `lifecycle.ts` defines `defineLifecycle`. A module's lifecycle is a pure event table with `from` statuses, a `to` status and optional actors. The function validates the table and returns query functions.
- **Typing and helpers**
  - `globals.d.ts` augments Express's `Request` with the fields middleware attaches: auth context, credential metadata, request ids, upload results, raw body and locale.
  - `infrastructure/object-guards.ts` holds small generic value guards and object helpers shared by i18n merging, locale trees, HTTP bodies and test factories.

## How it connects

The module's dependencies, as listed in the dependency graph, are:

- **`src/app/`, `src/infrastructure/*` and `src/kernel/`** — `createApp()` composes the app from these. The infrastructure subdirectories listed as dependencies are `adapters`, `config`, `http`, `i18n`, `persistence`, `runtime` and `surfaces`.
- **`src/modules/notes/`** — one of the domain modules that `modules.ts` registers through the generated list.
- **`src/types/`** — shared types, alongside `globals.d.ts`.
- **`scripts/`, `scripts/contracts/`, `scripts/docs/`** — `npm run regenerate` produces `modules.generated`. The contract and docs tooling also depends on `src/`. This page doesn't say how.
- **Root** — package scripts and the container image run `main.ts` and `worker.ts`.
- **Callers outside `src/`** — `tests/support/http.ts` and `scenarios/apply.ts` build the app through `createApp()` and skip `serve.ts`.

## Where to start

- `src/app.ts` shows how the app is assembled and what the start/stop lifecycle looks like.
- `src/main.ts`, then `src/serve.ts`, show the startup order and how a process goes from boot to serving traffic. Read `src/modules.ts` as well if you need to know how modules get enabled.

## Connected modules
```mermaid
flowchart LR
    m_src["src/"]
    m_scripts["scripts/<br/>22 files"]
    m_scripts_contracts["scripts/contracts/<br/>47 files"]
    m_scripts_docs["scripts/docs/<br/>20 files"]
    m_src_app["src/app/<br/>17 files"]
    m_src_infrastructure_adapters["src/infrastructure/adapters/<br/>36 files"]
    m_src_infrastructure_config["src/infrastructure/config/<br/>20 files"]
    m_src_infrastructure_http["src/infrastructure/http/<br/>33 files"]
    m_src_infrastructure_i18n["src/infrastructure/i18n/<br/>8 files"]
    m_src_infrastructure_persistence["src/infrastructure/persistence/<br/>20 files"]
    m_src_infrastructure_runtime["src/infrastructure/runtime/<br/>12 files"]
    m_src_infrastructure_surfaces["src/infrastructure/surfaces/<br/>6 files"]
    m_src_kernel["src/kernel/<br/>15 files"]
    m_src_modules_notes["src/modules/notes/<br/>29 files"]
    m_src_types["src/types/<br/>5 files"]
    m_src --- m_scripts
    m_src --- m_scripts_contracts
    m_src --- m_scripts_docs
    m_src --- m_src_app
    m_src --- m_src_infrastructure_adapters
    m_src --- m_src_infrastructure_config
    m_src --- m_src_infrastructure_http
    m_src --- m_src_infrastructure_i18n
    m_src --- m_src_infrastructure_persistence
    m_src --- m_src_infrastructure_runtime
    m_src --- m_src_infrastructure_surfaces
    m_src --- m_src_kernel
    m_src --- m_src_modules_notes
    m_src --- m_src_types
    style m_src stroke-width:3px
```

[[boilerplate-node-backend_ROOT|/ (repository root)]] · [[boilerplate-node-backend_scripts|scripts/]] · [[boilerplate-node-backend_scripts_contracts|scripts/contracts/]] · [[boilerplate-node-backend_scripts_docs|scripts/docs/]] · [[boilerplate-node-backend_src_app|src/app/]] · [[boilerplate-node-backend_src_infrastructure_adapters|src/infrastructure/adapters/]] · [[boilerplate-node-backend_src_infrastructure_config|src/infrastructure/config/]] · [[boilerplate-node-backend_src_infrastructure_http|src/infrastructure/http/]] · [[boilerplate-node-backend_src_infrastructure_i18n|src/infrastructure/i18n/]] · [[boilerplate-node-backend_src_infrastructure_persistence|src/infrastructure/persistence/]] · [[boilerplate-node-backend_src_infrastructure_runtime|src/infrastructure/runtime/]] · [[boilerplate-node-backend_src_infrastructure_surfaces|src/infrastructure/surfaces/]] · [[boilerplate-node-backend_src_kernel|src/kernel/]] · [[boilerplate-node-backend_src_modules_notes|src/modules/notes/]] · [[boilerplate-node-backend_src_types|src/types/]]

## Files
- `src/app.ts` — Exports `createApp()`, which builds one Express application. It registers the enabled modules, mounts the middleware stack and routes, and returns a start/stop lifecycle. Importing the file does not serve traffic. `src/serve.ts` is the only caller of `start()`. Tests use `.app` alone, and `scenarios/apply.ts` calls `boot()` without `start()`.
- `src/domain-primitives/lifecycle.ts` — Defines a module's lifecycle as a pure event table: named events, each with the statuses it may start from (`from`), the single status it lands on (`to`), and optionally which actors may trigger it. `defineLifecycle` validates the table and returns a small set of query functions. The table stays TypeScript. Per the file's doc comment, only the status enum and the `actions` flags go into the contract. The event-based shape follows Solidus/Symfony Workflow and maps one-to-one onto AIP-216's one-verb-per-transition.
- `src/domain-primitives/money.ts` — Defines `Money`, a branded integer type holding an amount in a currency's minor units. It also defines the conversions and arithmetic around it. The contract exposes decimal strings, but all arithmetic between the boundaries is done in integers, so totals stay exact and independent of order. `Money` is a compile-time brand only, so `toDecimalString` is the only way back out to text.
- `src/domain-primitives/time.ts` — The single place where durations (minute, hour, day) are spelled in milliseconds and seconds, plus a small set of zone-aware calendar helpers. It sits below every architectural tier so that `domain/` code can use these without importing a heavier module. Retention windows, cooldowns and TTLs are written in terms of the constants (e.g. `7 * DAY_MS`, `days * DAY_SECONDS`).
- `src/globals.d.ts` — Ambient type augmentation for Express. It extends `Request` in `express-serve-static-core` with the fields that middleware attaches at runtime: auth context, credential metadata, request ids, upload results, raw body and locale. Every handler sees these fields without importing anything at the call site.
- `src/infrastructure/object-guards.ts` — Small, generic value guards and object helpers that have no more specific home. They are narrow enough that unrelated call sites (i18n dictionary merging, locale key trees, HTTP request bodies, test factories) would otherwise each hand-write the same one.
- `src/main.ts` — The default process entry point: one process runs one app. It is what `npm start`, `npm run dev`, `e2e:serve`, `debug`, `dev:docker` and the production image's CMD run. Its main job is to fix the startup order so that environment loading, Mongoose defaults and OpenTelemetry tracing are all in place before the server loads.
- `src/modules.ts` — This file is the single registry of which domain modules this build serves. The module list is generated into `./modules.generated`, so this file names no module. Adding a module means creating a folder under `src/modules/` and running `npm run regenerate`. Removing one means deleting the folder and regenerating. This file re-exports the registry and derives two helpers from it.
- `src/serve.ts` — Executable entry point (`#!/usr/bin/env node`) that builds the app with `createApp()`, wires it to process signals, and starts it. It is the one place that actually calls `start()`. `main.ts` imports this file rather than `./app` directly, so the app is built, listening, and shut down gracefully on a signal. It is deliberately thin: `createApp` carries no opinion on whether the process should serve traffic, so callers that only need the app built (`tests/support/http.ts`, `scenarios/apply.ts`) skip this file.
- `src/worker.ts` — Entry point of the worker process. It's what `npm run dev:worker`, the `worker` compose service and the `worker` Deployment run. It uses the same image as `main.ts` with a different command. It bootstraps the environment, tracing and development doubles in a fixed order, then builds the worker, registers signal handlers and starts consuming.

---
[[boilerplate-node-backend_INDEX|← boilerplate-node-backend index]]
