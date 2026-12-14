---
source: tests/unit/app/development-doubles.test.ts
source_sha256: 0a9bec8660e7a4fc39dca3e7d8c29f36e115e60ac050fe6439c02281b0ed103e
context_sha256: 3d04b20a6331c61d3585dfa57455fdce8c629b01892d644012848a9c122adb5c
generated_at: 2026-12-14T08:53:27.920184+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/app/development-doubles.test.ts

## Purpose
Unit tests for `loadDevelopmentDoubles`, the single runtime path from `src/` into `scenarios/`. They cover its three branches (not development, development without `scenarios/`, development with the file) and check that the loader's hard-coded path still points at a real file.

## Key elements
- **`mockLoaded`**: a `jest.fn()` that counts imports of the doubles file.
- **`jest.mock('../../../scenarios/support/development-doubles', ...)`**: replaces the real doubles module with an empty object and calls `mockLoaded()` when it is imported. The real module writes `process.env` and the registries. The factory runs at import time, not hoist time, so `mockLoaded` already exists.
- **`emptyDirectory`**: a temp directory made with `mkdtempSync`. The "no scenarios/" test points `process.cwd()` at it, and `afterEach` removes it.
- **`beforeEach` / `afterEach`**: `beforeEach` clears `mockLoaded`. `afterEach` calls `jest.restoreAllMocks()` and deletes the temp directory.
- **Tests**:
  - Outside development (`NODE_ENV=production`), the loader resolves to `undefined` and nothing is imported.
  - Under `NODE_ENV=development`, the doubles file is imported exactly once.
  - Under development with a `cwd` that has no `scenarios/`, the loader rejects with an error matching `NODE_ENV=development … no \`scenarios/\` … NODE_ENV=production`.
  - `DEVELOPMENT_DOUBLES_PATH` joined to `process.cwd()` must exist on disk. A rename of the doubles file therefore has to move the loader with it.

## Relationships
- **`src/app/development-doubles.ts`**: the module under test. The tests import `loadDevelopmentDoubles` and `DEVELOPMENT_DOUBLES_PATH` from it through the `@app` alias.
- **`tests/support/environment.ts`**: supplies `setEnvironment`, which sets `NODE_ENV` for each test. It is imported through the `@tests/environment` alias.
- **`scenarios/support/development-doubles`**: not a graph neighbor, but it is mocked here. The final test checks the real file's path on disk.

## Notes
- The mock path is relative to the test file, while the loader imports `<cwd>/scenarios/support/development-doubles.ts`. The mock only intercepts it because jest's `cwd` is the repo root.
- The "no scenarios/" test fakes `process.cwd()` with `jest.spyOn`, so the real `scenarios/` directory is not needed to trigger the refusal.
- The existence check is the one thing static checks cannot see: it catches the literal path drifting from the actual file.
