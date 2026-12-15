---
source: tests/unit/app/main.test.ts
generated_at: 2026-12-14T13:35:10.396963+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/app/main.test.ts

## Purpose
Unit test for the default process entry `src/main.ts`. It checks the startup order: environment first, tracing next, development doubles after that, and `serve` last. The order matters because `serve` pulls in express and mongoose, which OpenTelemetry has to patch. `startTracing()` must therefore run before `serve` loads.

## Key elements
- `order: string[]`: a shared array that each mock pushes a label onto when it is touched. The test asserts on this array.
- Mocks for `@infrastructure/runtime/otel-sdk`: `startTracing` pushes `'tracing'`.
- Mocks for `@infrastructure/runtime/mongoose-boot`, `src/infrastructure/config/dotenv`, and `src/serve`: each pushes its label (`'mongoose-boot'`, `'dotenv'`, `'serve'`) when the module is loaded.
- Mock for `src/app/development-doubles`: `loadDevelopmentDoubles` pushes `'development-doubles'` and returns a resolved promise.
- The single test, `loads the environment, starts tracing, loads the development doubles, then serves`:
  - It imports `src/main`.
  - It waits one `setImmediate` tick so the dynamic `serve` import can settle.
  - It expects `['dotenv', 'mongoose-boot', 'tracing', 'development-doubles', 'serve']`.

## Relationships
This file has no graph neighbors. It stands alone and is not imported by other files in the dependency graph. At runtime it exercises `src/main.ts` and replaces the modules above with mocks, so their real implementations never run.

## Notes
- The `jest.mock` factories push to `order` at module-load time, except `startTracing` and `loadDevelopmentDoubles`, which push when they are called. The recorded order therefore reflects load order for some entries and call order for others.
- The `setImmediate` wait is needed because `serve` is loaded with a dynamic import. Without it, the assertion could run before `'serve'` is recorded.
- The `order` variable is declared before the `jest.mock` calls so the factories can reference it.
