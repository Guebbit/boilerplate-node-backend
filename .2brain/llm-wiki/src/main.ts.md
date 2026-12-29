---
source: src/main.ts
source_sha256: 86f52d82480679cf80c172badb4c448b24cc9bfa8d442775a27ff6ed603246dc
context_sha256: 9715015c743338bc66498ee3f3f99b6c2cb7ab20217930c03fb5b78516f41cd0
generated_at: 2026-12-29T06:14:50.977228+00:00
model: claude-code:claude-sonnet-5-5
---

# src/main.ts

## Purpose
The default process entry point: one process runs one app. It is what `npm start`, `npm run dev`, `e2e:serve`, `debug`, `dev:docker` and the production image's CMD run. It runs the startup steps in a fixed order, then loads the server.

## Key elements
- **Side-effect imports (`dotenv`, `mongoose-boot`)**: `dotenv` loads `.env` into the environment. `mongoose-boot` sets Mongoose defaults, which are read when schemas are built. Both must run before anything else.
- **`startTracing()`**: starts the OpenTelemetry SDK before `serve` loads express, http and the models, because OTel patches them as they are first required.
- **`loadDevelopmentDoubles()`**: registers the development doubles. It is a no-op outside `NODE_ENV=development`.
- **`import('./serve')`**: a dynamic import that builds the app, listens and wires the signal handlers. It is side-effect only, since nothing needs the instance back.
- **`.catch` handler**: logs "Could not load the server." with the error through `logger.error` and sets `process.exitCode = 1`.

## Relationships
- `src/infrastructure/config/dotenv.ts`: imported first, so `.env` is in the environment before any other import reads it.
- `src/infrastructure/runtime/mongoose-boot.ts`: imported before any model loads, to set the Mongoose defaults.
- `src/infrastructure/runtime/otel-sdk.ts`: supplies `startTracing`.
- `src/app/development-doubles.ts`: supplies `loadDevelopmentDoubles`, which runs after tracing and before `serve`. This registers the doubles before the config gate and any request.
- `src/infrastructure/adapters/logger.ts`: supplies `logger`, used to report a startup failure.
- `./serve`: loaded dynamically after the steps above.

## Notes
- `serve` is imported dynamically on purpose. A static import would be hoisted above `startTracing()` and defeat the patching order.
- To scale, run more copies of this entry. Don't fork inside it (see `docs/understand/scaling.md#how-to-run-more-than-one`).
- A startup failure sets `process.exitCode` to 1. It does not call `process.exit`.
