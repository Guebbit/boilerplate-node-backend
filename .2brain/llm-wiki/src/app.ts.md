---
source: src/app.ts
source_sha256: 2f1da52d2de03a13630be85e834974480a47da0f3f1cb514dfcf2525a8a93ef1
context_sha256: ee718421d1c3656c0e6f48dc9a79a94dcbe93efb6747f7d7501d04731f292715
generated_at: 2026-12-14T07:35:26.775906+00:00
model: claude-code:claude-sonnet-5-5
---

# src/app.ts

## Purpose
Exports `createApp()`, which builds one Express application: it installs config, registers every enabled module, mounts the full middleware stack and routes, and returns the app together with its `boot`/`start`/`stop` lifecycle. Importing the file does nothing. The side effects happen when `createApp()` is called. It does not decide to serve traffic. Per its own comments, a separate entry point is the one place that calls `start()`.

## Key elements
- **`createApp(options?)`** builds the app synchronously and returns an `AppInstance`. Each call is an independent instance with its own `activeServer` closure.
  - If the environment overrides option is set, it calls `installEnvironment` first.
  - It then runs `registerModules(enabledModules, APP_CONFIG_SLICES)`.
  - It logs "translation provider: none" when `isTranslationAvailable()` is false.
  - It then mounts the middleware stack and the routes.
- **`AppInstance`**:
  - `app` is the Express app, usable directly (for example by a supertest agent) with no boot.
  - `boot()` runs `bootProcess(WEB_SERVER_SELECTION_TIMEOUT_MS)`. This brings up the database, cache, queue and workers, then i18n and the validation messages. It does not bind a socket.
  - `start()` runs `boot()`, then `extension.afterBoot`, then `listenOn(app, NODE_PORT, NODE_HOST)`. Once listening it calls `applyServerTimeouts`, stores `activeServer` and calls `markServerListening()`. It is idempotent: if the server is already listening, it resolves with the running one.
  - `stop()` comes from `createStop(...)`. The in-flight promise is memoised, so concurrent callers share one shutdown.
- **`AppExtension`** has `install(app)` for extra routes and `afterBoot()` for a step between boot and listen. The demo profile is the only user. Production passes none.
- **`AppOptions`** has `env` (environment overrides) and `extension`.
- **Top-level side effects**: `import './infrastructure/config/dotenv'` runs first, then `startTracing()`.

## Relationships
- **`src/infrastructure/config/dotenv.ts`**: imported first, so `.env` is loaded before the config store reads the environment.
- **`src/infrastructure/config/store.ts`**: provides `installEnvironment` and `EnvironmentOverrides`, used for the environment overrides option.
- **`src/infrastructure/adapters/logger.ts`**: provides `logger`, used for the start and listening messages and the translation notice.
- **`src/app/config.ts`**: provides `APP_CONFIG_SLICES`, passed to `registerModules`.
- **`src/app/process-boot.ts`**: provides `bootProcess` (behind `boot`) and `createStop` (behind `stop`).
- **`src/app/security.ts`**: provides `installSecurity`, `installRequestParsing` and `applyServerTimeouts`.
- **`src/app/request-context.ts`**: provides `requestIdMiddleware` and `installRequestContext`.
- **`src/app/telemetry.ts`**, **`static-assets.ts`**, **`routes.ts`** and **`error-handling.ts`** provide `installTelemetry`, `installStatic`, `installRoutes` and `installErrorHandling`, each mounted onto the app.
- **`src/infrastructure/http/middlewares/connection-close.ts`**: provides `closeWhileDraining`, mounted first.
- **`src/infrastructure/http/middlewares/locale.ts`**: provides `attachLocale`, mounted before request parsing.
- **`scenarios/apply.ts`**: calls `boot()` but never `start()`, so it does not bind `NODE_PORT`. It installs the environment itself via `installEnvironment` before the first import of this file.
- **`package.json`**: listed as a graph neighbor. The file content shows no direct interaction with it.

## Notes
- **Middleware order is the behaviour.** The registration order is:
  1. `closeWhileDraining`
  2. `requestIdMiddleware`
  3. `installSecurity`
  4. `installStatic`
  5. `attachLocale`
  6. `installRequestParsing`
  7. `installRequestContext`
  8. `installTelemetry`
  9. the extension's `install`
  10. `installRoutes`
  11. `installErrorHandling`

  The in-file comments give the reasons:
  - The draining mark and request id come first so even refusals carry them.
  - Security comes before the rate limiter because `trust proxy` defines `request.ip`.
  - Static files come before the limiter so images do not spend the request budget.
  - The locale comes before parsing so 429/400/413/415 answers speak the caller's language.
  - The extension's routes must come before `installRoutes`, whose 404 catch-all would swallow them.
  - Error handling comes last because an Express error handler only catches what was mounted before it.
- **OTel ordering.** `startTracing()` must run before express, http and the models are imported. With a static import (a test or script), the imports are hoisted above the call, so it is only a safety net there. The comments say the main entry point starts tracing itself to guarantee the order.
- **The environment overrides are process-wide.** The last app built wins. Settings read at import time, such as a limiter's budget, only see overrides installed before this file is first imported.
- **Listening address.** `NODE_HOST` unset binds every interface. The demo profile sets it to loopback because its tokens are signed with a public secret.
- **Readiness.** `GET /readyz` answers 200 only after `markServerListening()`.
- **Demo `afterBoot`.** It runs before listen so a readiness probe never sees an unseeded app.
