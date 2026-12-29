---
tags:
  - 2brain
  - 2brain/module
  - project/boilerplate-node-backend
type: module
module: src/app/
files: 17
updated: 2026-12-29T05:31:52.294079+00:00
---

# src/app/

## Purpose

`src/app/` is the app tier: the composition layer that assembles the Express web process and the worker process from the modules and infrastructure beneath it. It decides which protections, routes, jobs and queue consumers are installed and in what order. It contains no domain logic. Modules mount themselves, and this layer iterates the enabled modules without naming any of them.

## Key parts

- **HTTP pipeline setup**
  - `security.ts` installs `trust proxy`, body guards and the body parser in a required order. It exposes two install steps so the caller can slot other middleware between them.
  - `secure-headers.ts` sets helmet-based headers shared by the web app and the worker listener, and refuses framing and `<base>`.
  - `request-context.ts` installs the request id and the access log / observability handle.
  - `telemetry.ts` installs Prometheus latency and in-flight metrics.
  - `static-assets.ts` serves uploaded images and public assets from the app itself.
- **Routing**
  - `routes.ts` mounts each enabled module's routers. It also sets the default cache header, the 405 handling and the final 404.
  - `system-routes.ts` holds the root ping, `/livez`, `/readyz` and `/.well-known/security.txt`.
  - `security-txt.ts` is the pure builder for the security.txt body. Publishing is opt-in, and the file is withheld once `Expires` has passed.
  - `config-routes.ts` serves public `GET /config`, composed from each enabled module's pre-sign-in data plus `supportEmail`.
- **Process lifecycle**
  - `process-boot.ts` holds the startup and shutdown sequences shared by web and worker. It connects the stores and queue, boots rendering and validation messages, and builds the graceful stop.
  - `boot-rendering.ts` boots translations, mail templates and admin copy overrides. It must run after `registerModules` and after the database connects.
  - `worker-process.ts` is the worker entry point. It runs a small HTTP listener for health checks and Prometheus scraping.
  - `workers.ts` registers queue consumers filtered by process role. Module-owned queues come from module manifests.
  - `jobs.ts` declares scheduled jobs that belong to no module: the upload quarantine reaper, the orphaned-image sweep and the outbox backstop.
- **Configuration and failure handling**
  - `config.ts` holds the app tier's own settings and the single list of every config slice validated at boot.
  - `error-handling.ts` provides the Express global error handler and the process-level `unhandledRejection` and `uncaughtException` handlers. Each failure is logged once and the client gets a generic response.
  - `development-doubles.ts` loads `scenarios/support/development-doubles.ts` through a runtime `import()` when `NODE_ENV=development`. This is the only path from `src/` into `scenarios/`.

## How it connects

- `src/infrastructure/*` (`adapters`, `config`, `http`, `i18n`, `observability`, `persistence`, `runtime`, `security`) supplies the handlers, stores, queue, translation and metrics pieces. This module chooses which of them to install and in what order. For example, the `security.ts` comment says infrastructure supplies the handlers and this file decides the order.
- `src/kernel/` and `src/types/` are connected in the dependency graph. The module manifests (`AppModule`, with its routers, jobs and queues) are what `routes.ts`, `workers.ts` and `config-routes.ts` iterate.
- `src/` itself: `src/app.ts` calls the install steps here, including the two `security.ts` steps. `createApp()` and the ops scripts both use the config list in `config.ts`.
- `scripts/` and `scripts/docs/` are connected in the graph. Ops scripts validate the same config list. `jobs.ts` points to `docs/reference/ops.md#scheduled-jobs`.
- `scenarios/` is reached only at runtime, through `development-doubles.ts`, so the production image does not need it.

## Where to start

- `process-boot.ts` shows the startup and shutdown order shared by the web and worker processes.
- `routes.ts` shows how modules plug into the HTTP surface. Read `security.ts` next for the middleware ordering rules.

## Connected modules
```mermaid
flowchart LR
    m_src_app["src/app/"]
    m_scripts["scripts/<br/>22 files"]
    m_scripts_docs["scripts/docs/<br/>20 files"]
    m_src["src/<br/>10 files"]
    m_src_infrastructure_adapters["src/infrastructure/adapters/<br/>36 files"]
    m_src_infrastructure_config["src/infrastructure/config/<br/>20 files"]
    m_src_infrastructure_http["src/infrastructure/http/<br/>33 files"]
    m_src_infrastructure_i18n["src/infrastructure/i18n/<br/>8 files"]
    m_src_infrastructure_observability["src/infrastructure/observability/<br/>20 files"]
    m_src_infrastructure_persistence["src/infrastructure/persistence/<br/>20 files"]
    m_src_infrastructure_runtime["src/infrastructure/runtime/<br/>12 files"]
    m_src_infrastructure_security["src/infrastructure/security/<br/>7 files"]
    m_src_kernel["src/kernel/<br/>15 files"]
    m_src_types["src/types/<br/>5 files"]
    m_src_app --- m_scripts
    m_src_app --- m_scripts_docs
    m_src_app --- m_src
    m_src_app --- m_src_infrastructure_adapters
    m_src_app --- m_src_infrastructure_config
    m_src_app --- m_src_infrastructure_http
    m_src_app --- m_src_infrastructure_i18n
    m_src_app --- m_src_infrastructure_observability
    m_src_app --- m_src_infrastructure_persistence
    m_src_app --- m_src_infrastructure_runtime
    m_src_app --- m_src_infrastructure_security
    m_src_app --- m_src_kernel
    m_src_app --- m_src_types
    style m_src_app stroke-width:3px
```

[[boilerplate-node-backend_ROOT|/ (repository root)]] · [[boilerplate-node-backend_scripts|scripts/]] · [[boilerplate-node-backend_scripts_docs|scripts/docs/]] · [[boilerplate-node-backend_src|src/]] · [[boilerplate-node-backend_src_infrastructure_adapters|src/infrastructure/adapters/]] · [[boilerplate-node-backend_src_infrastructure_config|src/infrastructure/config/]] · [[boilerplate-node-backend_src_infrastructure_http|src/infrastructure/http/]] · [[boilerplate-node-backend_src_infrastructure_i18n|src/infrastructure/i18n/]] · [[boilerplate-node-backend_src_infrastructure_observability|src/infrastructure/observability/]] · [[boilerplate-node-backend_src_infrastructure_persistence|src/infrastructure/persistence/]] · [[boilerplate-node-backend_src_infrastructure_runtime|src/infrastructure/runtime/]] · [[boilerplate-node-backend_src_infrastructure_security|src/infrastructure/security/]] · [[boilerplate-node-backend_src_kernel|src/kernel/]] · [[boilerplate-node-backend_src_types|src/types/]]

## Files
- `src/app/boot-rendering.ts` — Boots the layer that turns keys into human-readable text: translation files, mail templates, and admin-edited copy overrides. The web app and every scheduled job call it, so a mail reads the same wherever it is built. It must run after `registerModules` (on a tier with the `locales` module, that module's `onRegistered` installs the overlay reader) and after the database connects, since the overlay is read from the database.
- `src/app/config-routes.ts` — Defines the public `GET /config` endpoint. It returns what a client needs before it has a session: the support email (`NODE_SUPPORT_EMAIL`) plus one member from each enabled module that has pre-sign-in data, such as `operator`. The file belongs to no single module. Each module owns its own part, and this file composes the parts without naming any module. With no modules enabled, the endpoint still exists and returns only `supportEmail`.
- `src/app/config.ts` — Defines the app tier's own configuration (HTTP server bounds, trust-proxy hops, security.txt fields) and holds the single list of every configuration slice a process validates at boot. It lets a whole deployment environment be judged in one pass, whether the process starts via `createApp()` or via an ops script.
- `src/app/development-doubles.ts` — This file is the one runtime path from `src/` into `scenarios/`. When a process boots with `NODE_ENV=development`, it loads the development doubles from `scenarios/support/development-doubles.ts`. This replaces a per-script `--import`. The load is a runtime `import()` because the production image has no `scenarios/`. A static import would break the build and the `src-cannot-reach-scenarios` rule.
- `src/app/error-handling.ts` — Defines what happens to a failure nobody else handled, at two levels: inside a request (the Express global error handler) and outside one (process-level `unhandledRejection` and `uncaughtException` handlers). It logs each failure once and gives the client a safe, generic response.
- `src/app/jobs.ts` — Declares the scheduled jobs that belong to no module: the quarantine (upload) reaper, the orphaned-image sweep, and the outbox backstop. Jobs owned by a module are declared on that module's manifest (`AppModule.jobs`) instead. Operational docs: `docs/reference/ops.md#scheduled-jobs`.
- `src/app/process-boot.ts` — Holds the startup and shutdown sequences shared by the web process and the worker process, so the two cannot drift: a step added for one is a step the other has. It connects the stores and queue, boots rendering and validation messages, and builds the graceful stop. It does not bind consumers (the worker's last step) or open a listener (each process does that itself).
- `src/app/request-context.ts` — Sets up per-request context for the Express app: the request id and the access log / observability handle. The request id is handled separately from the rest because it is mounted earlier, since the access log and every audit entry record it. Everything else here attaches something the rest of the request reads, so it must be installed before the routes.
- `src/app/routes.ts` — Installs all HTTP routing on the Express app. Modules mount themselves: this file iterates `enabledModules` and mounts each module's declared routers, without naming any domain. It also sets the default cache header, the 405 handling, and the final 404 catch-all.
- `src/app/secure-headers.ts` — Defines the HTTP security headers shared by both processes: the web app and the worker's listener. It uses helmet's defaults but refuses framing and `<base>`, since neither process serves a page and nothing they answer should be framed (ASVS 5.0 3.4.3, 3.4.6).
- `src/app/security-txt.ts` — Builds the body of the `/.well-known/security.txt` file (RFC 9116) as a pure function over already-parsed settings, so the route and the tests share a single source. Publishing is opt-in: a fork never exposes the boilerplate author's contact, and the file is withheld again once its `Expires` date has passed.
- `src/app/security.ts` — Groups the transport-level protections and body parsing for the Express app in one place, because their order matters: `trust proxy` before anything reading `request.ip`, body guards before the parser, and the parser before anything reading `request.body`. It exposes two install steps so `src/app.ts` can serve static files, run the global limiter and open the access log between them. Infrastructure supplies the handlers. This file decides which ones the application installs and in what order.
- `src/app/static-assets.ts` — Installs the Express handler that serves uploaded images and other public assets from the configured public directory. The app serves them itself rather than through a reverse proxy, so the test suite can verify the security and caching guarantees.
- `src/app/system-routes.ts` — Defines the system-level routes that serve the process itself rather than any domain: the root ping, the liveness (`/livez`) and readiness (`/readyz`) probes, and `/.well-known/security.txt`. They sit outside `src/modules` because they belong to no business logic. The router is mounted at `/` by `app/routes.ts`.
- `src/app/telemetry.ts` — Installs Prometheus HTTP metrics on an Express app: per-request latency and an in-flight request gauge. It is meant to be mounted before the routes so the timer wraps the handler instead of running after it.
- `src/app/worker-process.ts` — Entry point for the worker process, one copy per `worker` service. It consumes jobs from the broker (sending email, digesting images, delivering webhooks). The web process only publishes. It boots the same stores, queue, translations and mail templates as the web process, then binds consumers last. It also runs a small HTTP listener for the container health check and the Prometheus scrape.
- `src/app/workers.ts` — Registers the queue consumers for the worker process. It decides which queues this build consumes, filters them by the process's role, attaches them to RabbitMQ, and starts the durable-fallback job drain. Module-owned queues are not named here; they are collected from each enabled module's manifest.

---
[[boilerplate-node-backend_INDEX|← boilerplate-node-backend index]]
