---
source: tests/unit/app/main.test.ts
generated_at: 2026-12-19T06:33:31.129765+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/app/main.test.ts

## Purpose
Unit test for the process entry `src/main.ts`. It checks the startup order: environment first, tracing next, development doubles after that, and `serve` last. `serve` loads express and mongoose, which OpenTelemetry must patch. That means `serve` has to be imported after `startTracing()` runs.

## Key elements
- `order: string[]`: a shared log that each mocked collaborator appends to when it is touched.
- Module mocks (`jest.mock`):
  - `@infrastructure/runtime/otel-sdk`: `startTracing` pushes `'tracing'`.
  - `@infrastructure/runtime/mongoose-boot`: pushes `'mongoose-boot'` when the module is loaded.
  - `src/infrastructure/config/dotenv`: pushes `'dotenv'` when the module is loaded.
  - `src/app/development-doubles`: `loadDevelopmentDoubles` pushes `'development-doubles'` and resolves.
  - `src/serve`: pushes `'serve'` when the module is loaded.
- The single test imports `src/main`, waits one `setImmediate` tick, and asserts `order` equals `['dotenv', 'mongoose-boot', 'tracing', 'development-doubles', 'serve']`.

## Relationships
No graph neighbors. The file is self-contained within the dependency graph. It only interacts with the modules it mocks, listed above, and the entry `src/main.ts`, which it imports dynamically.

## Notes
- `serve` is a dynamic import in `main.ts`. The test waits a `setImmediate` tick so that import can settle before it asserts.
- Because the mocks are factories that push to `order` on load, the order checks both module-load order and call order.
- The mocks are factory-style, so the real modules never run. The test checks sequencing only, not what each collaborator does.
