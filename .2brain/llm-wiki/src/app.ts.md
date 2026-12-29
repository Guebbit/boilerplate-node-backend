---
source: src/app.ts
source_sha256: efa18e7dca025e2df96b60ff34d012f4790e49f933c04449ea196e42d5da5d15
context_sha256: d393b5a4e15f5bcf84d9fba4a1641831b381681d520a5ce0faa4133f31423ccf
generated_at: 2026-12-29T05:12:35.711802+00:00
model: claude-code:claude-sonnet-5-5
---

# src/app.ts

## Purpose
Exports `createApp()`, which builds one Express application. It registers the enabled modules, mounts the middleware stack and routes, and returns a start/stop lifecycle. Importing the file does not serve traffic. `src/serve.ts` is the only caller of `start()`. Tests use `.app` alone, and `scenarios/apply.ts` calls `boot()` without `start()`.

## Key elements
- **`createApp(options?)`** builds the app synchronously and returns an `AppInstance`. It applies `options.env` through `installEnvironment` first, then creates the Express app. Next it calls `registerModules(enabledModules, APP_CONFIG_SLICES)` and logs when no translation provider is available. After that it mounts the middleware and routes. Each call produces an independent instance with its own `activeServer` closure.
- **`AppInstance`** has four members:
  - `app` is the mounted Express app.
  - `boot()` brings up the database, cache, queue and workers, i18n, and validation messages. It does not open a socket.
  - `start()` runs `boot()`, then the extension's `afterBoot`, then listens. It is idempotent while the server is listening.
  - `stop()` is a graceful shutdown, built by `createStop`. Its in-flight promise is memoised, so concurrent callers share one shutdown.
- **`AppExtension`** has an optional `install(app)` that mounts extra routes and an optional `afterBoot()` that runs between boot and listening. Only the demo profile (`scenarios/run-server.ts`) uses it.
- **`AppOptions`** has `env` (environment overrides) and `extension`.
- **Local `boot`** wraps `bootProcess(WEB_SERVER_SELECTION_TIMEOUT_MS)`, which gives the web process a short wait for a reachable Mongo server.
- **Top-level side effects**: it imports `./infrastructure/config/dotenv` first, then calls `startTracing()`.

## Relationships
- `infrastructure/config/dotenv` loads `.env` before the config store reads the environment. Tracing setup also reads config.
- `infrastructure/config/store` supplies `installEnvironment` and `EnvironmentOverrides`.
- `app/config` supplies `APP_CONFIG_SLICES`, which is passed to `registerModules`.
- `app/process-boot` supplies `bootProcess` and `createStop`.
- `app/security` supplies `installSecurity`, `installRequestParsing` and `applyServerTimeouts`. The timeouts are applied to the server right after it starts listening.
- `app/request-context` supplies `requestIdMiddleware` and `installRequestContext`.
- `app/telemetry` supplies `installTelemetry`.
- `app/static-assets` supplies `installStatic`.
- `app/routes` supplies `installRoutes`.
- `app/error-handling` supplies `installErrorHandling`.
- The middlewares `locale` (`attachLocale`), `rate-limit` (`rateLimiter`) and `connection-close` (`closeWhileDraining`) are mounted directly with `app.use`.
- `infrastructure/adapters/logger` supplies the `logger`, used for the "SERVER START" and "listening on port" lines and the translation notice.
- `package.json` is a graph neighbor. This file shows no direct use of it.
- It also uses `@infrastructure/runtime/*`: `otel-sdk`, `config`, `server-lifecycle`, `database` and `readiness`. `markServerListening()` makes `GET /readyz` answer 200 only after the server is listening.
- It uses `@kernel/registry`, `@kernel/translation` and `./modules` (`enabledModules`).

## Notes
- **Middleware order is the behaviour.** The order in `createApp` is:
  1. `closeWhileDraining`
  2. `requestIdMiddleware`
  3. `installSecurity`
  4. `installStatic`
  5. `attachLocale`
  6. `rateLimiter`
  7. `installRequestContext`
  8. `installTelemetry`
  9. `installRequestParsing`
  10. The extension routes, which must be mounted before the routes' own 404 catch-all.

  `installRoutes` and `installErrorHandling` come after these. Error handling has to be mounted last. The file's comments give the reasons for each position:
  - The draining mark is first so even refusals tell clients to reconnect.
  - The request id precedes security so refused requests can be correlated.
  - `trust proxy` in security determines `request.ip`, which the rate limiter keys on.
  - Static files come before the limiter so image loads don't spend the request budget.
  - The locale comes before the limiter and the parser so their 429/400/413/415 responses use the caller's language.
- **Tracing order.** `startTracing()` is only guaranteed to run early when `main.ts` starts it and imports this file dynamically. With a static import (a test or script), the imports are hoisted, so the call is only a safety net.
- **Process-wide env overrides.** `options.env` goes through the same parser and boot gate as the real environment. The config slices are process-wide, so the last app built wins. Settings read at import time (such as a limiter's budget) only see the override if it was installed before this file was first imported.
- **Bind address.** `NODE_HOST` and `NODE_PORT` come from `serverConfig()`. Unset, the host binds every interface. `run-server.ts` sets it to loopback because the demo's control surface has no login.
- **Demo `afterBoot`.** It runs before `listen`, so the frontend's readiness probe never sees an app that hasn't seeded its scenario.
- **Absent `locales` module.** The log line `translation provider: none — content is monolingual` marks this as a supported deployment shape.
