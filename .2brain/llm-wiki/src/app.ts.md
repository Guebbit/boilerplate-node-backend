---
source: src/app.ts
source_sha256: efa18e7dca025e2df96b60ff34d012f4790e49f933c04449ea196e42d5da5d15
context_sha256: d393b5a4e15f5bcf84d9fba4a1641831b381681d520a5ce0faa4133f31423ccf
generated_at: 2026-12-29T05:59:41.586362+00:00
model: claude-code:claude-sonnet-5-5
---

# src/app.ts

## Purpose
Exports `createApp()`, which builds one Express application. It registers the enabled modules, mounts the middleware stack and routes, and returns a start/stop lifecycle. Importing the file does nothing. The side effects (registering modules, mounting middleware) happen when `createApp()` is called. Nothing in this file decides to serve traffic. `src/serve.ts` is the one place that calls `start()` and wires it to process signals. The file also loads `.env` and starts OpenTelemetry before the other imports.

## Key elements
- **`createApp(options?)`** builds the app synchronously and returns an `AppInstance`. It validates module config and registers modules (`registerModules(enabledModules, APP_CONFIG_SLICES)`). It then mounts the middleware stack and routes. Each call creates an independent instance with its own `activeServer` closure.
- **`AppInstance`** has four members:
  - `app` is the mounted Express app. A supertest agent can use it without booting.
  - `boot()` brings up the database, cache, queue and workers, then i18n and validation messages. It does not open a socket.
  - `start()` runs `boot()`, then the extension's `afterBoot`, then listens. It is idempotent: if the server is already listening, it returns the running server.
  - `stop()` does a graceful shutdown. The in-flight promise is memoised, so concurrent callers share one shutdown. It is built with `createStop` from `@app/process-boot`.
- **`AppExtension`** has two optional hooks. `install(app)` mounts extra routes before the routes' 404 catch-all. `afterBoot()` runs between boot and listening. The demo profile (`scenarios/run-server.ts`) is the only user, and production passes none.
- **`AppOptions`** has `env`, which overlays environment variables through `installEnvironment` before anything reads settings, and `extension`.
- **Local `boot`** calls `bootProcess(WEB_SERVER_SELECTION_TIMEOUT_MS)`, the shared boot with the web process's short wait for Mongo.
- **Startup side effects:** the file imports `./infrastructure/config/dotenv` first and then calls `startTracing()` at module load.

## Relationships
- **`infrastructure/config/dotenv`** is imported first so `.env` is loaded before the config store reads the environment once. The tracing setup reads config.
- **`infrastructure/config/store`** supplies `installEnvironment` and `EnvironmentOverrides` for `AppOptions.env`.
- **`infrastructure/adapters/logger`** logs the server start line, the listening port, and a note when no translation provider is available.
- **`app/process-boot`** supplies `bootProcess` and `createStop`.
- **`app/config`** supplies `APP_CONFIG_SLICES`, passed to `registerModules`.
- **`app/security`** supplies `installSecurity` and `installRequestParsing`, plus `applyServerTimeouts`, which is applied to the server right after it starts listening.
- **`app/request-context`** supplies `requestIdMiddleware` and `installRequestContext`.
- **`app/telemetry`** supplies `installTelemetry`.
- **`app/static-assets`** supplies `installStatic`.
- **`app/routes`** supplies `installRoutes`.
- **`app/error-handling`** supplies `installErrorHandling`.
- **Middlewares:**
  - `connection-close` supplies `closeWhileDraining`.
  - `locale` supplies `attachLocale`.
  - `rate-limit` supplies `rateLimiter`.
- **`package.json`** is a graph neighbor, but the visible code shows no direct interaction.
- **Other imports:** the file also imports the runtime helpers `listenOn`, `serverConfig`, `markServerListening` and `WEB_SERVER_SELECTION_TIMEOUT_MS`, plus `registerModules` from `@kernel/registry`, `enabledModules` from `./modules`, and `isTranslationAvailable` from `@kernel/translation`.
- **Callers:** `tests/support/http.ts` uses only `.app`. `scenarios/apply.ts` calls `boot()` but never `start()`. `src/serve.ts` calls `start()`.

## Notes
- **Middleware order is behaviour.** In the order a request travels, the stack is:
  1. `closeWhileDraining`
  2. `requestIdMiddleware`
  3. `installSecurity`
  4. `installStatic`
  5. `attachLocale`
  6. `rateLimiter`
  7. `installRequestContext`
  8. `installTelemetry`
  9. `installRequestParsing`
  10. The extension routes, then the routes and error handling. The visible content stops before that part, so the exact calls are not described here.
- **Why that order:**
  - Draining comes first so every later refusal tells the client to reconnect.
  - The request id comes before security so a 429 is correlatable.
  - Security comes before the limiter because `trust proxy` determines `request.ip`.
  - Static files come before the limiter so asset requests don't spend the request budget.
  - The locale comes before the limiter and parsing so their error responses use the caller's language.
  - Context and telemetry come before parsing so refused bodies still leave an access line and a metric sample.
  - Error handling must be last, because an Express error handler only catches what was mounted before it.
- **OTel ordering.** `main.ts` starts tracing itself and imports this file dynamically. With a static import, as in a test or script, ES imports are hoisted above `startTracing()`. The call is then a safety net rather than an ordering guarantee.
- **`options.env` is process-wide.** The last app built wins. Settings read at import time (such as a limiter's budget) only see the override if `installEnvironment` ran before the first import of this file. `scenarios/apply.ts` does this.
- **`afterBoot` runs before `listen`.** This stops a readiness probe from seeing an app that hasn't seeded its scenario yet.
- **Readiness.** `markServerListening()` is called after listening. `GET /readyz` answers 200 only from that point.
- **Bind address.** `NODE_HOST` is unset by default, which binds every interface. The demo's `run-server.ts` sets it to loopback because its control surface has no login.
- **No translation provider.** A missing provider (the `locales` module absent) is a supported deployment. It logs `translation provider: none — content is monolingual`.
