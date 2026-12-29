---
source: src/main.ts
source_sha256: 86f52d82480679cf80c172badb4c448b24cc9bfa8d442775a27ff6ed603246dc
context_sha256: 9715015c743338bc66498ee3f3f99b6c2cb7ab20217930c03fb5b78516f41cd0
generated_at: 2026-12-29T05:25:38.332021+00:00
model: claude-code:claude-sonnet-5-5
---

# src/main.ts

## Purpose
The default process entry point: one process runs one app. It is what `npm start`, `npm run dev`, `e2e:serve`, `debug`, `dev:docker` and the production image's CMD run. Its main job is to fix the startup order so that environment loading, Mongoose defaults and OpenTelemetry tracing are all in place before the server loads.

## Key elements
- **Side-effect imports (`dotenv`, `mongoose-boot`)**: These come first. `dotenv` loads `.env` into the environment. `mongoose-boot` sets Mongoose defaults, which are read when schemas are built.
- **`startTracing()`**: Starts the OpenTelemetry SDK before express, http and the models load, because OTel patches them as they are first required.
- **`loadDevelopmentDoubles()`**: Registers the development doubles. It is a no-op outside `NODE_ENV=development`.
- **`import('./serve')`**: A dynamic import that builds the app, listens and wires the signal handlers. It is side-effect only, and nothing uses the returned instance.
- **`.catch` handler**: Logs "Could not load the server." with the error through `logger.error` and sets `process.exitCode = 1`.

## Relationships
- `src/infrastructure/config/dotenv.ts`: Imported first so `.env` is in the environment before any other import reads it.
- `src/infrastructure/runtime/mongoose-boot.ts`: Imported for its side effects, before any model loads.
- `src/infrastructure/runtime/otel-sdk.ts`: Provides `startTracing`, which is called before `./serve` loads.
- `src/app/development-doubles.ts`: Provides `loadDevelopmentDoubles`, which runs after tracing starts and before `./serve`. The doubles are therefore registered before the config gate and any request.
- `src/infrastructure/adapters/logger.ts`: Provides `logger`, used to report a failed startup.
- `./serve`: Loaded dynamically after the doubles resolve. It does the actual server work.

## Notes
- `serve` must stay a dynamic import. A static import would be hoisted above `startTracing()` and defeat the ordering.
- Scale by running more copies of this entry, not by forking inside it. See `docs/understand/scaling.md#how-to-run-more-than-one`.
- A startup failure does not call `process.exit`. It only sets `process.exitCode = 1`.
