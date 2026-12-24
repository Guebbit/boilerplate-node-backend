---
tags:
  - 2brain
  - 2brain/module
  - project/boilerplate-node-backend
type: module
module: src/infrastructure/runtime/
files: 12
updated: 2026-12-24T23:49:15.344131+00:00
---

# src/infrastructure/runtime/

## Purpose

`src/infrastructure/runtime/` manages the process's own lifecycle and runtime environment. That covers configuration, the MongoDB connection, Mongoose and OpenTelemetry bootstrap, readiness state, and graceful shutdown. It also holds a few small cross-cutting helpers: a provider registry, a "busy" error, post-commit failure handling, and a bounded wait for in-flight work.

## Key parts

- **Process configuration**
  - `config.ts` declares the environment, naming and logging, listen address, MongoDB location and tracing settings. It also defines the single "is this not a deployment?" check that safety behaviours use.
  - It uses relative imports only, because the logger sits on jest's `globalSetup` import chain, where the `@infrastructure` alias does not resolve.
- **Import-order bootstrap**
  - `mongoose-defaults.ts` sets Mongoose global options that are frozen when a schema is built. It imports only `mongoose`.
  - `mongoose-boot.ts` is a side-effect-only wrapper. Entry points import it first, because a function call placed after the imports would run too late (ES imports are hoisted).
  - `otel-sdk.ts` starts the OpenTelemetry Node SDK. It must load before express, http, the models and redis, which the instrumentation patches at `sdk.start()`. It also scrubs secrets and personal data and sets a safe trace-propagation policy.
  - `span-scrub.ts` is an exporter wrapper that keeps an error's type but drops its message text just before export.
- **Database**
  - `database.ts` owns the MongoDB connection lifecycle: global setup, connecting with retry/backoff, watching connection events, and shutdown.
  - It is separate from the demo profile's snapshot code in `scenarios/support/database-snapshot.ts`.
- **Lifecycle and readiness**
  - `readiness.ts` holds the state that `GET /readyz` reads: booted, draining, and whether the database is live.
  - `server-lifecycle.ts` sequences graceful shutdown. It closes the HTTP server, then tears down infrastructure in a fixed order, with a deadline.
  - `settle.ts` is a shared "wait for in-flight work, with a ceiling" helper. Adapters that must not exit mid-task use it.
- **Shared helpers**
  - `provider-registry.ts` is a generic name-to-implementation lookup. It backs the antibot, analytics, OAuth and mail providers and their test doubles. Callers decide what an unknown name does.
  - `busy.ts` defines `ServiceBusyError`, which is meant to be answered as a 503 with `Retry-After` when a bounded queue is full.
  - `after-commit.ts` runs work after a write has committed, such as audit rows, image hand-off and file removal. It logs failures instead of turning them into error responses.

## How it connects

The dependency list names these neighbours, but the file descriptions only show the following relationships:

- **`src/infrastructure/adapters/`**: `adapters/logger.ts` sits on jest's `globalSetup` import chain, which is why `config.ts` uses relative imports. `server-lifecycle.ts` calls the stop functions that adapters expose, and `settle.ts` is shared by adapters such as queue handlers and renders.
- **`src/infrastructure/http/`**: `readiness.ts` is the synchronous state behind `GET /readyz`. `ServiceBusyError` is meant to be mapped to a 503 response.
- **Entry points (`src/`, `src/app/`)**: they import `mongoose-boot.ts` and `otel-sdk.ts` before anything else, so the Mongoose defaults and instrumentation are in place before models and libraries load.
- **`scenarios/`**: `database.ts` is separate from the demo snapshot machinery in `scenarios/support/`.
- **Other listed modules** (`k8s/`, `scripts/`, `src/kernel/`, `src/modules/notes/`, `src/infrastructure/config/`, `src/infrastructure/observability/`, `src/infrastructure/persistence/`): the evidence above doesn't describe how this module relates to them.

## Where to start

- `config.ts`: it defines the process's environment and the "not a deployment" check that other behaviours depend on.
- `server-lifecycle.ts`, then `readiness.ts`: together they show how the process boots, reports readiness and shuts down. If you are touching entry-point imports, read `mongoose-boot.ts` and `otel-sdk.ts` as well, since import order matters there.

## Connected modules
```mermaid
flowchart LR
    m_src_infrastructure_runtime["src/infrastructure/runtime/"]
    m_k8s["k8s/<br/>24 files"]
    m_scenarios["scenarios/<br/>29 files"]
    m_scripts["scripts/<br/>50 files"]
    m_src["src/<br/>21 files"]
    m_src_app["src/app/<br/>16 files"]
    m_src_infrastructure["src/infrastructure/<br/>22 files"]
    m_src_infrastructure_adapters["src/infrastructure/adapters/<br/>36 files"]
    m_src_infrastructure_config["src/infrastructure/config/<br/>20 files"]
    m_src_infrastructure_http["src/infrastructure/http/<br/>33 files"]
    m_src_infrastructure_observability["src/infrastructure/observability/<br/>20 files"]
    m_src_infrastructure_persistence["src/infrastructure/persistence/<br/>19 files"]
    m_src_kernel["src/kernel/<br/>15 files"]
    m_src_modules_notes["src/modules/notes/<br/>53 files"]
    m_src_infrastructure_runtime --- m_k8s
    m_src_infrastructure_runtime --- m_scenarios
    m_src_infrastructure_runtime --- m_scripts
    m_src_infrastructure_runtime --- m_src
    m_src_infrastructure_runtime --- m_src_app
    m_src_infrastructure_runtime --- m_src_infrastructure
    m_src_infrastructure_runtime --- m_src_infrastructure_adapters
    m_src_infrastructure_runtime --- m_src_infrastructure_config
    m_src_infrastructure_runtime --- m_src_infrastructure_http
    m_src_infrastructure_runtime --- m_src_infrastructure_observability
    m_src_infrastructure_runtime --- m_src_infrastructure_persistence
    m_src_infrastructure_runtime --- m_src_kernel
    m_src_infrastructure_runtime --- m_src_modules_notes
    style m_src_infrastructure_runtime stroke-width:3px
```

[[boilerplate-node-backend_ROOT|/ (repository root)]] · [[boilerplate-node-backend_k8s|k8s/]] · [[boilerplate-node-backend_scenarios|scenarios/]] · [[boilerplate-node-backend_scripts|scripts/]] · [[boilerplate-node-backend_src|src/]] · [[boilerplate-node-backend_src_app|src/app/]] · [[boilerplate-node-backend_src_infrastructure|src/infrastructure/]] · [[boilerplate-node-backend_src_infrastructure_adapters|src/infrastructure/adapters/]] · [[boilerplate-node-backend_src_infrastructure_config|src/infrastructure/config/]] · [[boilerplate-node-backend_src_infrastructure_http|src/infrastructure/http/]] · [[boilerplate-node-backend_src_infrastructure_observability|src/infrastructure/observability/]] · [[boilerplate-node-backend_src_infrastructure_persistence|src/infrastructure/persistence/]] · [[boilerplate-node-backend_src_kernel|src/kernel/]] · [[boilerplate-node-backend_src_modules_notes|src/modules/notes/]]

## Files
- `src/infrastructure/runtime/after-commit.ts` — Provides a helper for work that runs after a write has been committed, such as an audit row, an image hand-off, or a file removal. Because the write is already true, a failure in these steps must not become an error response. The helper logs the failure and lets the caller carry on.
- `src/infrastructure/runtime/busy.ts` — Defines `ServiceBusyError`, the single error for "the server is at its limit and will not queue this request", meaning a bounded queue is full. It is meant to be answered as a 503 with a `Retry-After` hint, the same as an unreachable dependency or a query killed at its time limit. The server is temporarily unable to serve the request; the request itself is not refused (RFC 9110 §15.6.4).
- `src/infrastructure/runtime/config.ts` — Declares the process's own configuration: which environment it runs in, how it names and logs itself, where it listens, where its MongoDB is, and its tracing settings. It also defines the single "is this not a deployment?" check that safety behaviours key off. It uses relative imports only, because `src/infrastructure/adapters/logger.ts` sits on jest's `globalSetup` import chain, where the `@infrastructure` alias does not resolve.
- `src/infrastructure/runtime/database.ts` — Owns the MongoDB connection lifecycle for the app: configuring Mongoose globals, connecting with retry/backoff, watching connection events, and shutting the connection down. It is separate from the demo profile's snapshot machinery in `scenarios/support/database-snapshot.ts`.
- `src/infrastructure/runtime/mongoose-boot.ts` — A side-effect-only module that applies the project's Mongoose defaults when imported. Entry points import it first so the defaults are in place before any model module is evaluated. A plain function call placed after the imports would run too late, because ES imports are hoisted above it.
- `src/infrastructure/runtime/mongoose-defaults.ts` — Sets Mongoose global options that are frozen when a schema is built, so they must be applied before any model module loads. The file imports only `mongoose` (no other project modules) because it sits on the first import line of every entry point.
- `src/infrastructure/runtime/otel-sdk.ts` — Bootstraps the OpenTelemetry Node SDK for the app. It must be imported before `serve` loads the libraries it instruments (express, http, the models, redis), because the instrumentation packages patch those modules at `sdk.start()`. Anything loaded earlier produces no spans. The file also scrubs spans of secrets and personal data, and sets a safe trace-propagation policy for a publicly reachable API.
- `src/infrastructure/runtime/provider-registry.ts` — A small, generic "name in, implementation out" registry used as the single seam behind interchangeable providers (antibot, analytics, OAuth, and mail transports/test doubles). It only stores and looks up. Whether an unknown name throws or returns `undefined` is left to each caller.
- `src/infrastructure/runtime/readiness.ts` — Holds the process-lifecycle state that `GET /readyz` reads: whether the process has finished booting, whether it has started draining for shutdown, and whether the database connection is live. It is the synchronous read side for HTTP handlers. `server-lifecycle.ts` sequences the stop steps but exposes no queryable state. The only "I/O" here is a Mongoose property read.
- `src/infrastructure/runtime/server-lifecycle.ts` — Graceful shutdown orchestration. It closes the HTTP server and tears down infrastructure in a fixed order, with a deadline so a stuck teardown can't hang the process. It doesn't know how any adapter stops. It only sequences the stop calls each adapter already exposes.
- `src/infrastructure/runtime/settle.ts` — Provides a single helper for waiting out in-flight work during shutdown, with a time ceiling. Adapters that must not exit mid-task (queue handlers, renders) share it, so hung work cannot block shutdown indefinitely.
- `src/infrastructure/runtime/span-scrub.ts` — A span exporter wrapper that keeps an error's type but drops its message text before spans leave the process. It targets spans recorded by other libraries (e.g. the Mongoose instrumentation, which puts `err.message` on the span status and the exception event). It lives here because instrumentation options can't prevent this, and a Collector processor only protects deployments that run it. This is the last point before export. See `docs/operate/opentelemetry.md#who-may-name-a-trace`.

---
[[boilerplate-node-backend_INDEX|← boilerplate-node-backend index]]
