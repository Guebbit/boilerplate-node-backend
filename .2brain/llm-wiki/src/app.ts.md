---
source: src/app.ts
source_sha256: 2f1da52d2de03a13630be85e834974480a47da0f3f1cb514dfcf2525a8a93ef1
context_sha256: ee718421d1c3656c0e6f48dc9a79a94dcbe93efb6747f7d7501d04731f292715
generated_at: 2026-12-14T10:25:26.450414+00:00
model: claude-code:claude-sonnet-5-5
---

# src/app.ts

## Purpose
Exports `createApp()`, which builds one Express application: it installs config, registers every enabled module, mounts the middleware stack and routes, and returns the app together with its `boot`/`start`/`stop` lifecycle. Importing the file does nothing by itself. Calling `createApp()` is what registers modules and mounts middleware. The file also makes sure `.env` is loaded and OpenTelemetry tracing starts before the code it instruments.

## Key elements
- **`createApp(options?)`**: Builds the app synchronously and returns an `AppInstance`. It can be called more than once, and each call gets its own `activeServer` closure.
  - If `options.env` is set, it first calls `installEnvironment`.
  - It then calls `registerModules(enabledModules, APP_CONFIG_SLICES)`.
  - It logs an info message when no translation provider is available.
  - It mounts the middleware stack in a fixed order.
- **`AppInstance`**:
  - `app`: the mounted Express app, usable directly (for example by a supertest agent) without booting.
  - `boot()`: starts the database, cache, queue and workers, then i18n and validation messages. It does not open a socket.
  - `start()`: runs `boot()`, then the extension's `afterBoot`, then listens on `NODE_PORT`/`NODE_HOST`. It is idempotent while the server is already listening.
  - `stop()`: graceful shutdown built by `createStop`. The in-flight promise is memoised, so concurrent callers share one shutdown.
- **`AppOptions`**:
  - `env`: environment overrides laid over the process environment.
  - `extension`: an optional `AppExtension`.
- **`AppExtension`**:
  - `install(app)`: mounts extra routes before the routes' 404 catch-all.
  - `afterBoot()`: runs between `boot` and listening.
  - The only user is the demo profile, and production passes no extension.
- **Module-level side effects**: it imports `./infrastructure/config/dotenv` first, then calls `startTracing()` from `@infrastructure/runtime/otel-sdk`.

## Relationships
- **`src/infrastructure/config/dotenv.ts`** is imported first, so `.env` is loaded before the config store reads the environment.
- **`src/infrastructure/config/store.ts`** supplies `installEnvironment` and `EnvironmentOverrides` for the `env` option.
- **`src/app/config.ts`** supplies `APP_CONFIG_SLICES`, which is passed to `registerModules`.
- **`src/app/process-boot.ts`** supplies `bootProcess` (the shared boot, called with `WEB_SERVER_SELECTION_TIMEOUT_MS`) and `createStop`.
- **`src/app/security.ts`** supplies `installSecurity`, `installRequestParsing` and `applyServerTimeouts`. The last one is applied to the server right after it starts listening.
- **`src/app/request-context.ts`** supplies `requestIdMiddleware` and `installRequestContext`.
- **`src/app/static-assets.ts`**, **`src/app/telemetry.ts`**, **`src/app/routes.ts`** and **`src/app/error-handling.ts`** supply `installStatic`, `installTelemetry`, `installRoutes` and `installErrorHandling`.
- **`src/infrastructure/http/middlewares/locale.ts`** supplies `attachLocale`, and **`src/infrastructure/http/middlewares/connection-close.ts`** supplies `closeWhileDraining`.
- **`src/infrastructure/adapters/logger.ts`** supplies `logger`, used for the "SERVER START" and "listening" messages and the translation notice.
- **`scenarios/apply.ts`** calls `boot()` but never `start()`, so it never binds `NODE_PORT`. It also calls `installEnvironment` itself before the first import of this file.
- **`package.json`** is listed as a graph neighbor. The file shows no direct interaction with it.

## Notes
- **Middleware order is behavior.** The order is:
  1. `closeWhileDraining`
  2. `requestIdMiddleware`
  3. `installSecurity`
  4. `installStatic`
  5. `attachLocale`
  6. `installRequestParsing`
  7. `installRequestContext`
  8. `installTelemetry`
  9. extension routes
  10. `installRoutes`
  11. `installErrorHandling`
- **Why the order matters:**
  - The request id precedes security so that refused requests can still be correlated.
  - `trust proxy` determines what `request.ip` means, and the rate limiter keys on it.
  - Static files come before the limiter so page assets don't use up the request budget.
  - The locale precedes parsing so that 429 and parser errors answer in the caller's language.
  - Error handling is last because Express error handlers only catch what was mounted before them.
- **Who starts the server.** Nothing in this file decides to serve traffic. The file's comments say a separate entry point calls `start()` and wires it to process signals, and that the entry point starts OTel itself and imports this file dynamically. Tests use only the `app` object.
- **Tracing order.** When the file is imported statically, ES import hoisting runs the other imports before `startTracing()`. In that case the call is only a safety net.
- **Process-wide `env` overrides.** The config slices are process-wide, so the last app built wins. Settings read at import time (such as a limiter budget) only see the overrides if they were installed before the first import of this file.
- **Extension routes and `afterBoot`.** The extension's routes must be mounted before `installRoutes`, or its 404 catch-all would swallow them. `afterBoot` runs before listening so that a readiness probe never sees an app that has not been seeded yet. Only the demo profile passes an extension.
- **Readiness.** `markServerListening()` is called only after the server is listening and `activeServer` is set. `GET /readyz` starts answering 200 only from that point.
