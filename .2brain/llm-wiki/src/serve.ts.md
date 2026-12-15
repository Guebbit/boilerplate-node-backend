---
source: src/serve.ts
source_sha256: bf3093e8c1deb5c50efeb11d3436658cdb8aa17e6dae63b4dc624e33f4da51cb
context_sha256: 0350da3c6c1c7a0be6b2a18264e4a48b1f443e9818a25082a09aaec3e943eda2
generated_at: 2026-12-14T12:46:22.889906+00:00
model: claude-code:claude-sonnet-5-5
---

# src/serve.ts

## Purpose
Executable entry point (`#!/usr/bin/env node`) that builds the app with `createApp()`, wires it to process signals, and starts it. It is the one place that actually calls `start()`. `createApp` is kept free of any decision about whether the process should serve traffic. Callers that only need the built app, such as `tests/support/http.ts` and `scenarios/apply.ts`, don't need an environment flag to opt out.

## Key elements
- **Side-effect import of `mongoose-boot`**: runs first so Mongoose defaults are set before any model loads.
- **`const { start, stop } = createApp()`**: the single app instance this process serves.
- **`registerSignalHandlers(stop)`**: SIGTERM/SIGINT run `stop` for graceful shutdown. Per the source comment, it is a no-op under jest.
- **`start().catch(...)`**: starts listening. On a boot failure it calls `failBoot(error, stop)`, which tears down whatever already came up and exits non-zero.

The file has no exports.

## Relationships
- `src/app.ts`: supplies `createApp()`, which returns `start` and `stop`.
- `src/infrastructure/runtime/mongoose-boot.ts`: imported only for its side effect (Mongoose defaults).
- `src/infrastructure/runtime/server-lifecycle.ts`: supplies `registerSignalHandlers` and `failBoot`.

## Notes
- Import order matters: the `mongoose-boot` import must stay before `./app` so Mongoose defaults apply before models load.
- Per the file's header comment, `main.ts` imports this file rather than `./app` directly, because it wants the app built, listening, and gracefully closed on a signal.
- Don't import this file just to get an app instance, because importing it starts the server. Import `createApp` from `./app` for that.
