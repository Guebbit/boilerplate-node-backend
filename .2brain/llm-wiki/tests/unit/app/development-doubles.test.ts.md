---
source: tests/unit/app/development-doubles.test.ts
source_sha256: 0a9bec8660e7a4fc39dca3e7d8c29f36e115e60ac050fe6439c02281b0ed103e
context_sha256: 3d04b20a6331c61d3585dfa57455fdce8c629b01892d644012848a9c122adb5c
generated_at: 2026-12-14T13:34:47.891703+00:00
model: claude-code:claude-sonnet-5-5
---

# tests/unit/app/development-doubles.test.ts

## Purpose
Unit tests for `loadDevelopmentDoubles`, the single runtime path from `src/` into `scenarios/`. They cover the three branches of the loader (not development, development without `scenarios/`, development with the file) and check that the loader's hard-coded path still points at a real file.

## Key elements
- **`mockLoaded`**: a `jest.fn()` that counts imports of the doubles file.
- **`jest.mock('../../../scenarios/support/development-doubles', ...)`**: replaces the real doubles module with `{}`. The factory calls `mockLoaded()` when the module is imported, not when jest hoists the mock. The real module writes `process.env` and the registries, so the tests avoid loading it.
- **`emptyDirectory`**: a temp directory made with `mkdtempSync`. The "no scenarios/" test uses it as the working directory. `afterEach` removes it.
- **`beforeEach` / `afterEach`**: `beforeEach` clears `mockLoaded`. `afterEach` restores all spies and deletes the temp directory.
- **Test cases**
  - `NODE_ENV=production`: resolves to `undefined` and never imports the doubles.
  - `NODE_ENV=development`: imports the doubles exactly once.
  - Development with `process.cwd()` spied to an empty temp directory: rejects with an error that matches `NODE_ENV=development … no \`scenarios/\` … NODE_ENV=production`.
  - A path check: `existsSync(path.join(process.cwd(), DEVELOPMENT_DOUBLES_PATH))` is true. A rename of the doubles file therefore has to move the loader's path with it.

## Relationships
- **`src/app/development-doubles.ts`**: the module under test. The tests import `loadDevelopmentDoubles` and `DEVELOPMENT_DOUBLES_PATH` from it through the `@app/` alias.
- **`tests/support/environment.ts`**: provides `setEnvironment`, imported as `@tests/environment`. The tests use it to set `NODE_ENV` for each case.

## Notes
- The loader resolves the doubles file against `process.cwd()`, and under jest that is the repo root. The "no scenarios/" test works by mocking `process.cwd()`.
- The mocked module path is relative to the test file, so it has to resolve to the same file the loader imports.
- The last test needs no mock. It checks the real filesystem, which a static check cannot do.
