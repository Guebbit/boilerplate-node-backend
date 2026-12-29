---
tags:
  - 2brain
  - 2brain/module
  - project/boilerplate-node-backend
type: module
module: src/app/
files: 17
updated: 2026-12-29T06:48:13.900719+00:00
---

# src/app/

## Purpose

`src/app/` is the application tier that wires the web process and the worker process together. It owns boot and shutdown sequences, Express setup (context, security, telemetry, routing, error handling), config assembly, and the routes and jobs that belong to no domain module. Domain modules plug in through their manifests, and this tier never names them.

## Key parts

- **Process boot and entry**
  - `process-boot.ts` holds the startup and shutdown steps shared by web and worker, so the two can't drift. It connects stores and the queue, sets up rendering and validation messages, and provides the graceful stop.
  - `boot-rendering.ts` boots translations, mail templates and admin copy overrides. Web and every scheduled job call it, so a mail reads the same wherever it is built.
  - `worker-process.ts` is the worker entry point. It consumes broker jobs and runs a small HTTP listener for `/livez` and the Prometheus scrape.
  - `workers.ts` assembles the queue consumers (email, urgent email, image digest, plus each enabled module's) and registers the ones the process's role serves. It also drains the durable fallback queue.
  - `development-doubles.ts` is the single runtime `import()` from `src/` into `scenarios/`. It is used when `NODE_ENV=development`.
- **Express pipeline**
  - `request-context.ts` adds the request-id middleware and the access-log/observability handle.
  - `security.ts` orders `trust proxy`, body guards and the body parser.
  - `secure-headers.ts` sets helmet-based headers shared by both processes, and also refuses framing and `<base>`.
  - `telemetry.ts` adds Prometheus latency and in-flight metrics.
  - `static-assets.ts` serves public and uploaded files with hardened `express.static` options.
  - `error-handling.ts` has the global Express error handler plus process-level `unhandledRejection` and `uncaughtException` handlers. It logs once and returns a constant, safe response.
- **Routing**
  - `routes.ts` mounts every enabled module's `basePath` and router, sets the default cache header, and installs 405 handling and the 404 catch-all.
  - `system-routes.ts` serves the root ping, `/livez`, `/readyz` and `/.well-known/security.txt`.
  - `config-routes.ts` serves the public `GET /config`. It returns `supportEmail` plus each enabled module's pre-sign-in information.
  - `security-txt.ts` is the pure RFC 9116 body builder. It is opt-in and stops publishing once `Expires` passes.
- **Config and jobs**
  - `config.ts` defines the app tier's own settings and assembles the list of all config slices (infrastructure, kernel, app and module) that a process validates at boot.
  - `jobs.ts` declares the module-less scheduled jobs: the upload (quarantine) reaper, the orphaned-image sweep and the outbox backstop. Module jobs live on the module manifests.

## How it connects

- **Modules:** `routes.ts`, `config-routes.ts`, `workers.ts`, `config.ts` and `jobs.ts` iterate enabled modules and their manifests. The app composes what each module supplies and doesn't depend on any domain by name.
- **`src/infrastructure/`:** infrastructure supplies the handlers, stores, queue, observability and config slices. Files such as `security.ts` and `process-boot.ts` decide which of these are installed and in what order. The relevant subfolders are `http/`, `persistence/`, `adapters/`, `observability/` and `config/`.
- **`src/kernel/`:** its config slices are validated together with the app's and infrastructure's in `config.ts`.
- **`scenarios/`:** reached only through the runtime import in `development-doubles.ts`, which keeps production builds and the `src-cannot-reach-scenarios` rule intact.
- **`scripts/` and `scripts/docs/`, and the repository root:** these are linked in the dependency graph. `src/app.ts` at the root consumes the install steps from here, and `jobs.ts` points to `docs/reference/ops.md#scheduled-jobs`.

## Where to start

- `process-boot.ts`: shows the shared startup and shutdown sequence that both processes follow.
- `routes.ts`: shows how modules mount themselves and how the request pipeline ends. Read `security.ts` alongside it for the ordering constraints.

## Connected modules
```mermaid
flowchart LR
    m_src_app["src/app/"]
    m_scripts["scripts/<br/>77 files"]
    m_scripts_docs["scripts/docs/<br/>20 files"]
    m_src_infrastructure["src/infrastructure/<br/>37 files"]
    m_src_infrastructure_adapters["src/infrastructure/adapters/<br/>36 files"]
    m_src_infrastructure_config["src/infrastructure/config/<br/>20 files"]
    m_src_infrastructure_http["src/infrastructure/http/<br/>33 files"]
    m_src_infrastructure_observability["src/infrastructure/observability/<br/>20 files"]
    m_src_infrastructure_persistence["src/infrastructure/persistence/<br/>20 files"]
    m_src_kernel["src/kernel/<br/>15 files"]
    m_src_app --- m_scripts
    m_src_app --- m_scripts_docs
    m_src_app --- m_src_infrastructure
    m_src_app --- m_src_infrastructure_adapters
    m_src_app --- m_src_infrastructure_config
    m_src_app --- m_src_infrastructure_http
    m_src_app --- m_src_infrastructure_observability
    m_src_app --- m_src_infrastructure_persistence
    m_src_app --- m_src_kernel
    style m_src_app stroke-width:3px
```

[[boilerplate-node-backend_ROOT|/ (repository root)]] · [[boilerplate-node-backend_scripts|scripts/]] · [[boilerplate-node-backend_scripts_docs|scripts/docs/]] · [[boilerplate-node-backend_src_infrastructure|src/infrastructure/]] · [[boilerplate-node-backend_src_infrastructure_adapters|src/infrastructure/adapters/]] · [[boilerplate-node-backend_src_infrastructure_config|src/infrastructure/config/]] · [[boilerplate-node-backend_src_infrastructure_http|src/infrastructure/http/]] · [[boilerplate-node-backend_src_infrastructure_observability|src/infrastructure/observability/]] · [[boilerplate-node-backend_src_infrastructure_persistence|src/infrastructure/persistence/]] · [[boilerplate-node-backend_src_kernel|src/kernel/]]

## Files
- `src/app/boot-rendering.ts` — Boots everything that turns a key into human-readable text: translation files, mail templates, and admin-edited copy overrides. The web app and every scheduled job call it, so a mail reads the same wherever it is built.
- `src/app/config-routes.ts` — Defines the public `GET /config` endpoint. It returns what a client needs before it has a session: the support email (`NODE_SUPPORT_EMAIL`) plus a member from each enabled module that has pre-sign-in information (for example, `operator`, who runs the site). The file lives outside any module because the answer belongs to no single module owner. Each module supplies its own part, and this file composes them without naming any module. With no modules enabled, the endpoint still exists and returns only `supportEmail`.
- `src/app/config.ts` — Defines the app tier's own configuration (HTTP server bounds, trust-proxy hop count, and the contact fields served at `/.well-known/security.txt`) and assembles the single list of every config slice a process validates at boot. Infrastructure, kernel, and app slices are judged together in one pass. Module slices come from each module manifest.
- `src/app/development-doubles.ts` — This file is the single runtime entry point from `src/` into `scenarios/`. When a process boots with `NODE_ENV=development`, it loads the development doubles from here. This replaces a per-script `--import`. It uses a runtime `import()` because the production image has no `scenarios/` directory. A static import would break the build and the `src-cannot-reach-scenarios` rule.
- `src/app/error-handling.ts` — Defines what happens to a failure nobody else handled, at two levels: inside a request (the Express global error handler) and outside one (process-level `unhandledRejection` and `uncaughtException` handlers). It logs each failure once and answers the client with a safe, constant response.
- `src/app/jobs.ts` — Declares the scheduled jobs that belong to no module: the upload (quarantine) reaper, the orphaned-image sweep, and the outbox backstop. Jobs owned by a module are declared on that module's manifest (`AppModule.jobs`) instead. See `docs/reference/ops.md#scheduled-jobs`.
- `src/app/process-boot.ts` — Holds the startup and shutdown sequences that the web process and the worker process share, so the two can't drift apart: a step added for one is automatically a step for the other. It connects the stores and queue, sets up rendering and validation messages, and provides the graceful stop. It does not bind queue consumers (the worker's own last step) or open a listener (each process does that itself).
- `src/app/request-context.ts` — Sets up per-request context for the Express app: a request-id middleware and the installation of the access log / observability handle. Everything here attaches data that later request handling reads, so it must be mounted before the routes.
- `src/app/routes.ts` — Installs all HTTP routing on the Express app. Modules mount themselves: this file iterates `enabledModules` and mounts each module's declared `basePath` and router, without knowing any domain names. It also sets the default cache header, mounts the system and config routes, installs 405 handling, and ends with the 404 catch-all.
- `src/app/secure-headers.ts` — Defines the HTTP security headers shared by both processes: the web app and the worker's listener. It uses helmet's defaults and additionally refuses framing and `<base>`. Neither process serves a page, so nothing they answer should be framed (ASVS 5.0 3.4.3, 3.4.6).
- `src/app/security-txt.ts` — Builds the body of the security.txt document (RFC 9116), served at the `/.well-known/security.txt` URL path, as a pure function over already-parsed settings. The route and the tests share this one source. Publishing is opt-in, so a fork never exposes the boilerplate author's contact. The output also switches off once its `Expires` date passes.
- `src/app/security.ts` — Groups the transport-level protections and body parsing for the Express app. It exists because ordering matters: `trust proxy` must come before anything reading `request.ip`, body guards before the parser, and the parser before anything reading `request.body`. It exposes two install steps, so `src/app.ts` can serve static files, run the global limiter and open the access log between them. Infrastructure supplies the handlers. This file decides which ones the application installs and in what order.
- `src/app/static-assets.ts` — Installs the Express handler that serves uploaded images and other public assets from the configured public directory. The app serves them itself, not through a reverse proxy, so the security and caching behavior stays under test. It applies hardened `express.static` options plus per-file response headers.
- `src/app/system-routes.ts` — Defines the system-level routes that serve the process itself rather than a business domain: the root ping, the liveness (`/livez`) and readiness (`/readyz`) probes, and `/.well-known/security.txt`. It lives in `src/app` instead of `src/modules` because these routes belong to no domain's business logic. `app/routes.ts` mounts the router at `/`.
- `src/app/telemetry.ts` — Installs Prometheus HTTP metrics on an Express app: per-request latency and an in-flight request gauge. It is meant to be mounted before the routes so the timer wraps the handler instead of running after it.
- `src/app/worker-process.ts` — Entry point for the worker process, one copy per `worker` service. It consumes jobs from the broker (sending email, digesting images, delivering webhooks). The web process only publishes jobs. The worker also runs a small HTTP listener for `GET /livez` (container health check) and the Prometheus scrape, on `NODE_WORKER_PORT`. It does not serve the API's routes, run the scheduler (`cron` does) or hold the rate-limit store.
- `src/app/workers.ts` — Queue-consumer registration for the worker process. It assembles the full list of consumers for this build (email, urgent email, image digest, plus every enabled module's own consumers) and registers the ones the process's role serves. It also starts draining the durable fallback queue for those same channels.

---
[[boilerplate-node-backend_INDEX|← boilerplate-node-backend index]]
