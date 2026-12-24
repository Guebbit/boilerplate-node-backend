---
tags:
  - 2brain
  - 2brain/module
  - project/boilerplate-node-backend
type: module
module: src/app/
files: 16
updated: 2026-12-24T23:48:28.928913+00:00
---

# src/app/

## Purpose

`src/app/` is the application tier: it assembles the Express web process and the worker process from infrastructure pieces and domain modules. It owns what belongs to no single module: security and request middleware, system and config routes, error handling, shared startup and shutdown, scheduled-job declarations, and queue-consumer registration. It names no domain itself. Modules mount their own routers, jobs and queues through their manifests.

## Key parts

- **HTTP pipeline**
  - `security.ts` installs `trust proxy`, the rate limiter and the body parsers, in that order. It is split into two installs so static files can be served between them.
  - `request-context.ts` handles the request id, the access log and the observability handle.
  - `telemetry.ts` adds Prometheus latency and in-flight metrics.
  - `static-assets.ts` serves uploaded images and public assets from disk.
- **Routing**
  - `routes.ts` iterates `enabledModules` and mounts each module's routers. It also sets the default cache header, the 405 handling and the final 404.
  - `system-routes.ts` holds the root ping, the liveness and readiness probes, and `security.txt`.
  - `config-routes.ts` serves the public `GET /config`. It returns `supportEmail` plus whatever pre-sign-in information each enabled module supplies.
  - `security-txt.ts` is a pure builder for the RFC 9116 body. Publishing is opt-in, and the file is withheld once its `Expires` date has passed.
- **Error handling**
  - `error-handling.ts` provides the Express global error handler and the `unhandledRejection` and `uncaughtException` process handlers. `installErrorHandling` wires both.
- **Process lifecycle**
  - `process-boot.ts` holds the startup and shutdown sequences shared by the web and worker processes. It connects the stores and queue, boots rendering and validation messages, and builds the graceful stop.
  - `boot-rendering.ts` boots translations, mail templates and admin copy overrides. It must run after `registerModules` and after the database connects.
  - `development-doubles.ts` loads `scenarios/` doubles through a runtime `import()` when `NODE_ENV=development`.
- **Worker side**
  - `worker-process.ts` is the worker entry. It consumes broker jobs and runs a small HTTP listener for the health check and metrics.
  - `workers.ts` registers queue consumers filtered by role, including module-owned queues from manifests. It also starts the durable-fallback job drain.
  - `jobs.ts` declares the scheduled jobs that belong to no module: the quarantine reaper, the orphaned-image sweep and the outbox backstop.
- **Configuration**
  - `config.ts` defines the app tier's own settings (HTTP bounds, trust-proxy hops, security.txt fields). It also holds the single list of every configuration slice validated at boot.

## How it connects

- **`src/infrastructure/*`** (adapters, config, http, observability, persistence, runtime): `app/` composes these. Infrastructure supplies the handlers, stores, metrics and runtime pieces. `app/` decides which are installed and in what order.
- **`src/kernel/`**: `app/` builds on its shared primitives. The evidence here does not say which ones.
- **`src/` (modules and `src/app.ts`)**: `src/app.ts` calls into `app/` to build the Express app. `routes.ts`, `workers.ts` and `jobs.ts` pull routers, queues and jobs from each enabled module's manifest (`AppModule.jobs` and similar) without naming any module.
- **`scenarios/`**: reached only through the runtime `import()` in `development-doubles.ts`. A static import would break the production build and the `src-cannot-reach-scenarios` rule.
- **`scripts/`**: ops scripts can use the configuration list in `config.ts` to validate a whole environment without starting the app. The `scripts/docs/` link is not explained by the evidence here.

## Where to start

- `routes.ts` shows how the web app is put together and how modules plug in.
- `process-boot.ts` shows the startup and shutdown sequence shared by the web and worker processes.

## Connected modules
```mermaid
flowchart LR
    m_src_app["src/app/"]
    m_scenarios["scenarios/<br/>29 files"]
    m_scripts["scripts/<br/>50 files"]
    m_scripts_docs["scripts/docs/<br/>19 files"]
    m_src["src/<br/>21 files"]
    m_src_infrastructure["src/infrastructure/<br/>22 files"]
    m_src_infrastructure_adapters["src/infrastructure/adapters/<br/>36 files"]
    m_src_infrastructure_config["src/infrastructure/config/<br/>20 files"]
    m_src_infrastructure_http["src/infrastructure/http/<br/>33 files"]
    m_src_infrastructure_observability["src/infrastructure/observability/<br/>20 files"]
    m_src_infrastructure_persistence["src/infrastructure/persistence/<br/>19 files"]
    m_src_infrastructure_runtime["src/infrastructure/runtime/<br/>12 files"]
    m_src_kernel["src/kernel/<br/>15 files"]
    m_src_app --- m_scenarios
    m_src_app --- m_scripts
    m_src_app --- m_scripts_docs
    m_src_app --- m_src
    m_src_app --- m_src_infrastructure
    m_src_app --- m_src_infrastructure_adapters
    m_src_app --- m_src_infrastructure_config
    m_src_app --- m_src_infrastructure_http
    m_src_app --- m_src_infrastructure_observability
    m_src_app --- m_src_infrastructure_persistence
    m_src_app --- m_src_infrastructure_runtime
    m_src_app --- m_src_kernel
    style m_src_app stroke-width:3px
```

[[boilerplate-node-backend_ROOT|/ (repository root)]] · [[boilerplate-node-backend_scenarios|scenarios/]] · [[boilerplate-node-backend_scripts|scripts/]] · [[boilerplate-node-backend_scripts_docs|scripts/docs/]] · [[boilerplate-node-backend_src|src/]] · [[boilerplate-node-backend_src_infrastructure|src/infrastructure/]] · [[boilerplate-node-backend_src_infrastructure_adapters|src/infrastructure/adapters/]] · [[boilerplate-node-backend_src_infrastructure_config|src/infrastructure/config/]] · [[boilerplate-node-backend_src_infrastructure_http|src/infrastructure/http/]] · [[boilerplate-node-backend_src_infrastructure_observability|src/infrastructure/observability/]] · [[boilerplate-node-backend_src_infrastructure_persistence|src/infrastructure/persistence/]] · [[boilerplate-node-backend_src_infrastructure_runtime|src/infrastructure/runtime/]] · [[boilerplate-node-backend_src_kernel|src/kernel/]]

## Files
- `src/app/boot-rendering.ts` — Boots the layer that turns keys into human-readable text: translation files, mail templates, and admin-edited copy overrides. The web app and every scheduled job call it, so a mail reads the same wherever it is built. It must run after `registerModules` (on a tier with the `locales` module, that module's `onRegistered` installs the overlay reader) and after the database connects, since the overlay is read from the database.
- `src/app/config-routes.ts` — Defines the public `GET /config` endpoint, which returns what a client needs before it has a session: the support email (`NODE_SUPPORT_EMAIL`) plus a member from each enabled module that has pre-sign-in information (for example `operator`). It lives in `app/` rather than in a module because the answer belongs to no single module. Each module supplies its own part and this file composes them without naming any. With no modules enabled, it still works and returns `supportEmail` alone.
- `src/app/config.ts` — Defines the app tier's own configuration (HTTP server bounds, trust-proxy hops, security.txt fields) and holds the single list of every configuration slice a process validates at boot. It lets a whole deployment environment be judged in one pass, whether the process starts via `createApp()` or via an ops script.
- `src/app/development-doubles.ts` — Provides the single runtime entry point from `src/` into `scenarios/`. When a process runs with `NODE_ENV=development`, it loads the development doubles at boot, so no per-script `--import` is needed. It uses a runtime `import()` because the production image has no `scenarios/` directory. A static import would break the build and the `src-cannot-reach-scenarios` rule.
- `src/app/error-handling.ts` — Defines what happens to a failure nobody else handled, at two levels. Inside a request, it provides the Express global error handler. Outside a request, it provides the `unhandledRejection` and `uncaughtException` process handlers. `installErrorHandling` wires both up.
- `src/app/jobs.ts` — Declares the scheduled jobs that belong to no module: the quarantine (upload) reaper, the orphaned-image sweep, and the outbox backstop. Jobs owned by a module are declared on that module's manifest (`AppModule.jobs`) instead. Operational docs: `docs/reference/ops.md#scheduled-jobs`.
- `src/app/process-boot.ts` — Holds the startup and shutdown sequences shared by the web process and the worker process, so the two cannot drift: a step added for one is a step the other has. It connects the stores and queue, boots rendering and validation messages, and builds the graceful stop. It does not bind consumers (the worker's last step) or open a listener (each process does that itself).
- `src/app/request-context.ts` — Sets up per-request context for the Express app: the request id and the access log / observability handle. The request id is handled separately from the rest because it is mounted earlier, since the access log and every audit entry record it. Everything else here attaches something the rest of the request reads, so it must be installed before the routes.
- `src/app/routes.ts` — Installs all HTTP routing on the Express app. Modules mount themselves: this file iterates `enabledModules` and mounts each module's declared routers, without naming any domain. It also sets the default cache header, the 405 handling, and the final 404 catch-all.
- `src/app/security-txt.ts` — Builds the body of the `/.well-known/security.txt` file (RFC 9116) as a pure function over already-parsed settings, so the route and the tests share a single source. Publishing is opt-in: a fork never exposes the boilerplate author's contact, and the file is withheld again once its `Expires` date has passed.
- `src/app/security.ts` — Groups the transport-level protections and body parsing for the Express app. Order matters: `trust proxy` comes before the rate limiter (which keys on the resolved client IP), the rate limiter before body parsers (so a throttled flood doesn't pay for parsing), and parsers before anything reading the request body. It is split into two installs so `src/app.ts` can serve static files between them. Infrastructure supplies the handlers; this file decides which are installed and in what order.
- `src/app/static-assets.ts` — Installs the Express middleware that serves uploaded images and other public assets from disk. It is served by the app itself rather than a reverse proxy, so its safety and caching guarantees can be covered by the test suite.
- `src/app/system-routes.ts` — Defines the process-level HTTP routes that belong to no domain module: the root ping, the liveness and readiness probes, and the `security.txt` disclosure file. It lives in `src/app` rather than `src/modules` because it holds no business logic. `src/app/routes.ts` mounts it at `/`.
- `src/app/telemetry.ts` — Installs Prometheus HTTP metrics on an Express app: per-request latency and an in-flight request gauge. It is meant to be mounted before the routes so the timer wraps the handler instead of running after it.
- `src/app/worker-process.ts` — Defines the worker process: the per-`worker`-service entry that consumes jobs from the broker (sending emails, digesting images, delivering webhooks). The web process only publishes jobs. It also runs a small HTTP listener for the container health check and the Prometheus scrape. It does not serve the API's routes, run the scheduler (`cron` does) or hold the rate-limit store.
- `src/app/workers.ts` — Registers the queue consumers for the worker process. It decides which queues this build consumes, filters them by the process's role, attaches them to RabbitMQ, and starts the durable-fallback job drain. Module-owned queues are not named here; they are collected from each enabled module's manifest.

---
[[boilerplate-node-backend_INDEX|← boilerplate-node-backend index]]
