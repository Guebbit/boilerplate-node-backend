---
tags:
  - 2brain
  - 2brain/module
  - project/target-repo
type: module
module: src/infrastructure/runtime/
files: 12
updated: 2026-12-14T09:40:31.452774+00:00
---

# src/infrastructure/runtime/

## Purpose

This module holds the process-level runtime plumbing for the server: its own configuration, the MongoDB connection lifecycle, OpenTelemetry bootstrapping, readiness state, and graceful shutdown. It also contains a few small shared helpers, namely a provider registry, a "service busy" error, a post-commit helper, and a bounded wait for in-flight work. Several files are order-sensitive and must be imported first by entry points.

## Key parts

- **Configuration**
  - `config.ts` declares the environment, naming and logging, listen address, MongoDB location and tracing settings. It also defines the single "is this not a deployment?" check that safety behaviours key off. It uses relative imports only, because the logger sits on jest's `globalSetup` import chain, where the `@infrastructure` alias doesn't resolve.
- **Mongoose setup (import-order sensitive)**
  - `mongoose-defaults.ts` sets Mongoose global options that are frozen when a schema is built. It imports only `mongoose`.
  - `mongoose-boot.ts` is a side-effect-only import that applies those defaults. Entry points import it first, so the defaults are in place before any model module is evaluated.
  - `database.ts` owns the connection lifecycle: Mongoose globals, connecting with retry/backoff, watching connection events, and shutting the connection down.
- **Telemetry**
  - `otel-sdk.ts` bootstraps the OpenTelemetry Node SDK. It must load before express, http, the models and redis, because the instrumentation patches those modules at `sdk.start()`. It also scrubs URLs, Redis statements and caller addresses from spans, and refuses trace context from untrusted callers.
  - `span-scrub.ts` is an exporter wrapper that keeps an error's type but drops its message text. This is the last point before spans are exported.
- **Lifecycle and readiness**
  - `server-lifecycle.ts` runs graceful shutdown. It closes the HTTP server and tears down infrastructure in a fixed order under a deadline, using the stop calls each adapter already exposes.
  - `readiness.ts` holds the state `GET /readyz` reads (booting, listening or draining, and whether Mongoose is connected). It is the synchronous read side for HTTP handlers.
  - `settle.ts` waits out in-flight work during shutdown with a time ceiling. Queue handlers and renders share it.
- **Small shared helpers**
  - `provider-registry.ts` is a generic name-to-implementation registry behind interchangeable providers (antibot, analytics, OAuth, mail). It only stores and looks up; callers decide how to handle unknown names.
  - `busy.ts` defines `ServiceBusyError`, raised when a bounded queue is full. It is meant to be answered as a 503 with `Retry-After`.
  - `after-commit.ts` runs work after a write has committed (audit row, image hand-off, file removal). It logs failures instead of turning them into error responses.

## How it connects

The dependency list shows connections to `src/infrastructure/adapters/`, `http/`, `observability/`, `persistence/`, `config/`, `src/app/`, `src/kernel/`, `src/modules/notes/`, `scenarios/` and `scripts/`. The evidence only supports these specific relationships:

- `src/infrastructure/adapters/logger.ts` depends on `config.ts`, and it sits on jest's `globalSetup` import chain. That is why `config.ts` avoids the `@infrastructure` alias.
- `server-lifecycle.ts` sequences the stop calls that adapters expose, and `settle.ts` is shared by adapters that must not exit mid-task. `server-lifecycle.ts` is deliberately decoupled from Express middleware and route mounting.
- `readiness.ts` is read by HTTP handlers serving `/readyz`.
- `database.ts` is kept separate from the demo profile's snapshot machinery in `scenarios/support/database-snapshot.ts`.
- `busy.ts` and `provider-registry.ts` are generic seams that callers elsewhere use. The mail and OAuth providers are examples of the latter.
- The tracing files tie into the operations doc `docs/operate/opentelemetry.md`.

## Where to start

- `server-lifecycle.ts` shows how the process stops and which parts it coordinates. Read it alongside `readiness.ts` for the boot, listen and drain states.
- `config.ts` shows what the process is configured with. Then read `mongoose-boot.ts` and `otel-sdk.ts` to understand the import-order constraints that entry points must respect.

## Connected modules
```mermaid
flowchart LR
    m_src_infrastructure_runtime["src/infrastructure/runtime/"]
    m_scenarios["scenarios/<br/>29 files"]
    m_scripts["scripts/<br/>35 files"]
    m_src["src/<br/>21 files"]
    m_src_app["src/app/<br/>16 files"]
    m_src_infrastructure["src/infrastructure/<br/>22 files"]
    m_src_infrastructure_adapters["src/infrastructure/adapters/<br/>36 files"]
    m_src_infrastructure_config["src/infrastructure/config/<br/>20 files"]
    m_src_infrastructure_http["src/infrastructure/http/<br/>33 files"]
    m_src_infrastructure_observability["src/infrastructure/observability/<br/>20 files"]
    m_src_infrastructure_persistence["src/infrastructure/persistence/<br/>19 files"]
    m_src_kernel["src/kernel/<br/>15 files"]
    m_src_modules_notes["src/modules/notes/<br/>52 files"]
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

[[target-repo_ROOT|/ (repository root)]] · [[target-repo_scenarios|scenarios/]] · [[target-repo_scripts|scripts/]] · [[target-repo_src|src/]] · [[target-repo_src_app|src/app/]] · [[target-repo_src_infrastructure|src/infrastructure/]] · [[target-repo_src_infrastructure_adapters|src/infrastructure/adapters/]] · [[target-repo_src_infrastructure_config|src/infrastructure/config/]] · [[target-repo_src_infrastructure_http|src/infrastructure/http/]] · [[target-repo_src_infrastructure_observability|src/infrastructure/observability/]] · [[target-repo_src_infrastructure_persistence|src/infrastructure/persistence/]] · [[target-repo_src_kernel|src/kernel/]] · [[target-repo_src_modules_notes|src/modules/notes/]]

## Files
- `src/infrastructure/runtime/after-commit.ts` — Provides a helper for work that runs after a write has been committed, such as an audit row, an image hand-off, or a file removal. Because the write is already true, a failure in these steps must not become an error response. The helper logs the failure and lets the caller carry on.
- `src/infrastructure/runtime/busy.ts` — Defines `ServiceBusyError`, the single error for "the server is at its limit and will not queue this request", meaning a bounded queue is full. It is meant to be answered as a 503 with a `Retry-After` hint, the same as an unreachable dependency or a query killed at its time limit. The server is temporarily unable to serve the request; the request itself is not refused (RFC 9110 §15.6.4).
- `src/infrastructure/runtime/config.ts` — Declares the process's own configuration: which environment it runs in, how it names and logs itself, where it listens, where its MongoDB is, and its tracing settings. It also defines the single "is this not a deployment?" check that safety behaviours key off. It uses relative imports only, because `src/infrastructure/adapters/logger.ts` sits on jest's `globalSetup` import chain, where the `@infrastructure` alias does not resolve.
- `src/infrastructure/runtime/database.ts` — Owns the MongoDB connection lifecycle for the app: configuring Mongoose globals, connecting with retry/backoff, watching connection events, and shutting the connection down. It is separate from the demo profile's snapshot machinery in `scenarios/support/database-snapshot.ts`.
- `src/infrastructure/runtime/mongoose-boot.ts` — A side-effect-only module that applies the project's Mongoose defaults when imported. Entry points import it first so the defaults are in place before any model module is evaluated. A plain function call placed after the imports would run too late, because ES imports are hoisted above it.
- `src/infrastructure/runtime/mongoose-defaults.ts` — Sets Mongoose global options that are frozen when a schema is built, so they must be applied before any model module loads. The file imports only `mongoose` (no other project modules) because it sits on the first import line of every entry point.
- `src/infrastructure/runtime/otel-sdk.ts` — Bootstraps the OpenTelemetry Node SDK. It must be imported before `serve` loads express, http, the models and redis, because the instrumentation packages patch those modules at `sdk.start()` time. Much of the file is privacy hardening: it scrubs URLs, Redis statements and caller addresses from spans, and it refuses to adopt trace context from untrusted callers.
- `src/infrastructure/runtime/provider-registry.ts` — A small, generic "name in, implementation out" registry used as the single seam behind interchangeable providers (antibot, analytics, OAuth, and mail transports/test doubles). It only stores and looks up. Whether an unknown name throws or returns `undefined` is left to each caller.
- `src/infrastructure/runtime/readiness.ts` — Holds the process-level state that `GET /readyz` reads: whether the process is still booting, listening, or draining for shutdown, and whether the Mongoose connection is currently up. It is separate from `server-lifecycle.ts`, which sequences the stop steps but exposes no queryable state. This file is the synchronous read side for HTTP handlers and does no I/O beyond reading a Mongoose property.
- `src/infrastructure/runtime/server-lifecycle.ts` — Graceful shutdown orchestration. It closes the HTTP server and tears down infrastructure in a fixed order, under a deadline so a stuck teardown cannot hang the process. It only sequences the stop calls each adapter already exposes. It does not know how any adapter stops, and it is decoupled from Express middleware and route mounting.
- `src/infrastructure/runtime/settle.ts` — Provides a single helper for waiting out in-flight work during shutdown, with a time ceiling. Adapters that must not exit mid-task (queue handlers, renders) share it, so hung work cannot block shutdown indefinitely.
- `src/infrastructure/runtime/span-scrub.ts` — A span exporter wrapper that keeps an error's type but drops its message text before spans leave the process. It targets spans recorded by other libraries (e.g. the Mongoose instrumentation, which puts `err.message` on the span status and the exception event). It lives here because instrumentation options can't prevent this, and a Collector processor only protects deployments that run it. This is the last point before export. See `docs/operate/opentelemetry.md#who-may-name-a-trace`.

---
[[target-repo_INDEX|← target-repo index]]
