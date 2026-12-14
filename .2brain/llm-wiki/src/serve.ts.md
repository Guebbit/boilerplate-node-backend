---
source: src/serve.ts
source_sha256: bf3093e8c1deb5c50efeb11d3436658cdb8aa17e6dae63b4dc624e33f4da51cb
context_sha256: 0350da3c6c1c7a0be6b2a18264e4a48b1f443e9818a25082a09aaec3e943eda2
generated_at: 2026-12-14T08:21:07.831519+00:00
model: claude-code:claude-sonnet-5-5
---

# src/serve.ts

## Purpose
Executable entry point (`#!/usr/bin/env node`) that builds the app with `createApp()`, wires it to process signals, and starts it. It is the one place that actually calls `start()`. `main.ts` imports this file rather than `./app` directly, so the app is built, listening, and shut down gracefully on a signal. It is deliberately thin: `createApp` carries no opinion on whether the process should serve traffic, so callers that only need the app built (`tests/support/http.ts`, `scenarios/apply.ts`) skip this file.

## Key elements
- `import '@infrastructure/runtime/mongoose-boot'`: imported first, for its side effect only. Mongoose defaults must be set before any model loads.
- `const { start, stop } = createApp()`: composes the single app this process serves.
- `registerSignalHandlers(stop)`: SIGTERM/SIGINT run `stop` for graceful shutdown. Per the source comment, it is a no-op under jest.
- `void start().catch((error) => failBoot(error, stop))`: starts listening. On a boot failure, `failBoot` tears down whatever already came up and exits non-zero.

The file has no exports.

## Relationships
- `src/app.ts`: provides `createApp()`, which returns `start` and `stop`. This file calls `createApp()` and `start()`.
- `src/infrastructure/runtime/mongoose-boot.ts`: side-effect import that sets Mongoose defaults. It must stay the first import.
- `src/infrastructure/runtime/server-lifecycle.ts`: provides `registerSignalHandlers` and `failBoot`.

## Notes
- Import order matters: `mongoose-boot` must load before `./app` pulls in any models.
- Importing this module starts the server, so import `./app` instead when you only want to build the app (e.g. in tests).
