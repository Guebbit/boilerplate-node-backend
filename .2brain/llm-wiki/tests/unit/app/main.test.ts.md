---
source: tests/unit/app/main.test.ts
source_sha256: 1523fc98318ebf59727e93d1440d8d65510e1fc7ed7efedf9ce7c09f287f10ec
context_sha256: 1db6f1e92515af6467e76d17917651897685b578d8c480dda6db78731674b2a0
generated_at: 2026-12-14T08:53:47.967029+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/app/main.test.ts

## Purpose
Unit test for the process entry `src/main.ts`. It verifies the startup order: environment loading first, tracing next, development doubles after that, and `serve` last. The order matters because `serve` pulls in express and mongoose, which OpenTelemetry must patch, so `serve` has to load after `startTracing()` runs.

## Key elements
- `order` — a string array that every mock appends to, recording the order in which the entry's collaborators are touched.
- `jest.mock` calls — replace the entry's collaborators with recorders:
  - `@infrastructure/runtime/otel-sdk`: `startTracing` pushes `'tracing'`.
  - `@infrastructure/runtime/mongoose-boot`: pushes `'mongoose-boot'` when the module loads.
  - `src/infrastructure/config/dotenv`: pushes `'dotenv'` when the module loads.
  - `src/app/development-doubles`: `loadDevelopmentDoubles` pushes `'development-doubles'` and returns a resolved promise.
  - `src/serve`: pushes `'serve'` when the module loads.
- Single test, `'loads the environment, starts tracing, loads the development doubles, then serves'`:
  - Dynamically imports `src/main`.
  - Waits one `setImmediate` tick so the dynamic `serve` import can settle.
  - Asserts `order` equals `['dotenv', 'mongoose-boot', 'tracing', 'development-doubles', 'serve']`.

## Relationships
No graph neighbors are listed, so this file has no tracked dependencies in the graph. It is self-contained: all its collaborators are replaced with Jest mocks, and the real versions of those modules are not run.

## Notes
- `serve` is loaded via a dynamic import in the entry, so the test needs the `setImmediate` wait before asserting.
- Mocks that run side effects at module load (`dotenv`, `mongoose-boot`, `serve`) record their position through the factory function. `startTracing` and `loadDevelopmentDoubles` record only when called.
- The `@infrastructure/...` alias paths are mocked alongside relative `../../../src/...` paths. The alias is presumably resolved by Jest config, which is not visible here.
