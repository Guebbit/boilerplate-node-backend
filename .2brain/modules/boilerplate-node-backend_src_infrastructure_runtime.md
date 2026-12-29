---
tags:
  - 2brain
  - 2brain/module
  - project/boilerplate-node-backend
type: module
module: src/infrastructure/runtime/
files: 12
updated: 2026-12-29T05:33:15.269125+00:00
---

# src/infrastructure/runtime/

## Purpose

`src/infrastructure/runtime/` holds the process-level plumbing for the server: its own configuration, the MongoDB connection, OpenTelemetry bootstrap, and the startup, readiness and shutdown lifecycle. It also holds a few small shared helpers: a provider registry, a bounded-wait helper, a "service busy" error, and a post-commit helper.

## Key parts

- **Configuration**
  - `config.ts` declares the process's environment, naming and logging, listen address, MongoDB location and trace destination. It also has the helpers that tell a deployment from a relaxed (development/test) environment.
  - It uses relative imports only, because the logger reads it and the logger sits on jest's `globalSetup` import chain, where the `@infrastructure` alias doesn't resolve.
- **Mongoose and database**
  - `mongoose-defaults.ts` sets Mongoose global options that are frozen when a schema is built. It imports only `mongoose`.
  - `mongoose-boot.ts` is a side-effect-only module that applies those defaults. Entry points import it first, so the defaults are in place before any model loads.
  - `database.ts` owns the connection lifecycle: process-wide settings, connecting with exponential-backoff retry, logging drops and recoveries, and closing the pool.
- **Tracing**
  - `otel-sdk.ts` bootstraps the OpenTelemetry Node SDK. It must be imported before `serve` loads the libraries it instruments. It also holds the span privacy logic: URL redaction, a public-endpoint propagator, inbound-trace linking and IP pseudonymisation.
  - `span-scrub.ts` is an exporter wrapper that keeps an error's type but drops its message text, as the last step before export.
- **Lifecycle**
  - `readiness.ts` is the synchronous state behind `GET /readyz`: booted, draining, and whether the database connection is live.
  - `server-lifecycle.ts` runs graceful shutdown and boot-failure handling. It calls each adapter's existing stop function in a fixed order under a deadline.
  - `settle.ts` waits out in-flight work during shutdown with a time ceiling. Adapters that must not exit mid-task share it.
- **Shared helpers**
  - `provider-registry.ts` is a generic name-to-implementation registry. It sits behind the antibot, analytics, OAuth and mail providers. It only stores and looks up, and each caller decides what an unknown name does.
  - `busy.ts` defines `ServiceBusyError`, for when a bounded queue is full. It is meant to be answered as a 503 with a `Retry-After` hint.
  - `after-commit.ts` runs work after a write has committed (audit row, image hand-off, file removal). It logs a failure instead of turning it into an error response.

## How it connects

The dependency graph links this module to `src/infrastructure/adapters/`, `http/`, `persistence/`, `observability/`, `config/` and `i18n/`, and to `src/app/`, `src/kernel/` and `src/modules/notes/services/`. The evidence here supports only a few specific relationships:

- Adapters expose the stop calls that `server-lifecycle.ts` sequences. The lifecycle code does not know how any adapter stops. Adapters that must not exit mid-task use `settle.ts`.
- The logger in `adapters/logger.ts` reads `config.ts`, which is why `config.ts` limits itself to relative imports.
- HTTP handlers read `readiness.ts` for `GET /readyz`. `server-lifecycle.ts` has no knowledge of Express middleware or route mounting.
- `ServiceBusyError` is meant to be mapped to a 503 response.
- Persistence models depend on `mongoose-boot.ts` having run first, because their schemas freeze the Mongoose options when they are built.

The supplied evidence doesn't say how the other listed modules use this one.

## Where to start

- `server-lifecycle.ts`: shows how boot failure and graceful shutdown are sequenced, and it points to the other runtime pieces.
- `config.ts`: the process's environment and deployment checks, which the rest of the module and the logger rely on.

If you are changing entry-point imports, read `mongoose-boot.ts` and `otel-sdk.ts` too. Both depend on import order.

## Connected modules
```mermaid
flowchart LR
    m_src_infrastructure_runtime["src/infrastructure/runtime/"]
    m_scripts["scripts/<br/>22 files"]
    m_src["src/<br/>10 files"]
    m_src_app["src/app/<br/>17 files"]
    m_src_infrastructure_adapters["src/infrastructure/adapters/<br/>36 files"]
    m_src_infrastructure_config["src/infrastructure/config/<br/>20 files"]
    m_src_infrastructure_http["src/infrastructure/http/<br/>33 files"]
    m_src_infrastructure_i18n["src/infrastructure/i18n/<br/>8 files"]
    m_src_infrastructure_observability["src/infrastructure/observability/<br/>20 files"]
    m_src_infrastructure_persistence["src/infrastructure/persistence/<br/>20 files"]
    m_src_kernel["src/kernel/<br/>15 files"]
    m_src_modules_notes_services["src/modules/notes/services/<br/>7 files"]
    m_src_infrastructure_runtime --- m_scripts
    m_src_infrastructure_runtime --- m_src
    m_src_infrastructure_runtime --- m_src_app
    m_src_infrastructure_runtime --- m_src_infrastructure_adapters
    m_src_infrastructure_runtime --- m_src_infrastructure_config
    m_src_infrastructure_runtime --- m_src_infrastructure_http
    m_src_infrastructure_runtime --- m_src_infrastructure_i18n
    m_src_infrastructure_runtime --- m_src_infrastructure_observability
    m_src_infrastructure_runtime --- m_src_infrastructure_persistence
    m_src_infrastructure_runtime --- m_src_kernel
    m_src_infrastructure_runtime --- m_src_modules_notes_services
    style m_src_infrastructure_runtime stroke-width:3px
```

[[boilerplate-node-backend_ROOT|/ (repository root)]] · [[boilerplate-node-backend_scripts|scripts/]] · [[boilerplate-node-backend_src|src/]] · [[boilerplate-node-backend_src_app|src/app/]] · [[boilerplate-node-backend_src_infrastructure_adapters|src/infrastructure/adapters/]] · [[boilerplate-node-backend_src_infrastructure_config|src/infrastructure/config/]] · [[boilerplate-node-backend_src_infrastructure_http|src/infrastructure/http/]] · [[boilerplate-node-backend_src_infrastructure_i18n|src/infrastructure/i18n/]] · [[boilerplate-node-backend_src_infrastructure_observability|src/infrastructure/observability/]] · [[boilerplate-node-backend_src_infrastructure_persistence|src/infrastructure/persistence/]] · [[boilerplate-node-backend_src_kernel|src/kernel/]] · [[boilerplate-node-backend_src_modules_notes_services|src/modules/notes/services/]]

## Files
- `src/infrastructure/runtime/after-commit.ts` — Provides a helper for work that runs after a write has been committed, such as an audit row, an image hand-off, or a file removal. Because the write is already true, a failure in these steps must not become an error response. The helper logs the failure and lets the caller carry on.
- `src/infrastructure/runtime/busy.ts` — Defines `ServiceBusyError`, the single error for "the server is at its limit and will not queue this request", meaning a bounded queue is full. It is meant to be answered as a 503 with a `Retry-After` hint, the same as an unreachable dependency or a query killed at its time limit. The server is temporarily unable to serve the request; the request itself is not refused (RFC 9110 §15.6.4).
- `src/infrastructure/runtime/config.ts` — Declares the process's own configuration: which environment it runs in, how it names and logs itself, where it listens, where MongoDB is, and where traces go. It also exposes the helpers that decide whether the process counts as a "deployment" or a relaxed (development/test) environment. It uses relative imports only, because `adapters/logger.ts` sits on jest's `globalSetup` import chain, where the `@infrastructure` alias doesn't resolve, and the logger reads this file.
- `src/infrastructure/runtime/database.ts` — Owns the MongoDB connection lifecycle through the Mongoose singleton. It applies process-wide Mongoose settings, connects with exponential-backoff retry, logs connection drops and recoveries, and shuts the pool down. Snapshot tooling for the demo profile lives elsewhere (`scenarios/support/database-snapshot.ts`).
- `src/infrastructure/runtime/mongoose-boot.ts` — A side-effect-only module that applies the Mongoose defaults at process start. Entry points import it as their first project import so the defaults are in place before any model module is evaluated. Calling the function after the imports would be too late, because ES imports are hoisted above the call.
- `src/infrastructure/runtime/mongoose-defaults.ts` — Sets Mongoose global options that are frozen when a schema is built, so they must be applied before any model module loads. The file imports only `mongoose` (no other project modules) because it sits on the first import line of every entry point.
- `src/infrastructure/runtime/otel-sdk.ts` — Bootstraps the OpenTelemetry Node SDK. It must be imported before `serve` loads the libraries it instruments (express, http, the models, redis), because the instrumentation packages patch those modules at `sdk.start()`. Anything loaded earlier produces no spans. The file also holds the privacy and security logic for spans: URL redaction, a public-endpoint propagator, inbound-trace linking, and IP pseudonymisation.
- `src/infrastructure/runtime/provider-registry.ts` — A small, generic "name in, implementation out" registry used as the single seam behind interchangeable providers (antibot, analytics, OAuth, and mail transports/test doubles). It only stores and looks up. Whether an unknown name throws or returns `undefined` is left to each caller.
- `src/infrastructure/runtime/readiness.ts` — Holds the process-lifecycle state that `GET /readyz` reads: whether the process has finished booting, whether it has started draining for shutdown, and whether the database connection is live. It is the synchronous read side for HTTP handlers. `server-lifecycle.ts` sequences the stop steps but exposes no queryable state. The only "I/O" here is a Mongoose property read.
- `src/infrastructure/runtime/server-lifecycle.ts` — Orchestrates graceful shutdown and boot-failure handling for the HTTP server and its infrastructure. It sequences the stop calls that each adapter already exposes, in a fixed order and under a deadline, so a stuck teardown cannot hang the process. It has no knowledge of Express middleware or route mounting, and it doesn't know how any individual adapter stops.
- `src/infrastructure/runtime/settle.ts` — Provides a single helper for waiting out in-flight work during shutdown, with a time ceiling. Adapters that must not exit mid-task (queue handlers, renders) share it, so hung work cannot block shutdown indefinitely.
- `src/infrastructure/runtime/span-scrub.ts` — A span exporter wrapper that keeps an error's type but drops its message text before spans leave the process. It targets spans recorded by other libraries (e.g. the Mongoose instrumentation, which puts `err.message` on the span status and the exception event). It lives here because instrumentation options can't prevent this, and a Collector processor only protects deployments that run it. This is the last point before export. See `docs/operate/opentelemetry.md#who-may-name-a-trace`.

---
[[boilerplate-node-backend_INDEX|← boilerplate-node-backend index]]
