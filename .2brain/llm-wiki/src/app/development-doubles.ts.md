---
source: src/app/development-doubles.ts
source_sha256: 8068f4f36e9a87d5aaca1b1d641c9a6936504460d521683fc02fb82b2ed01f52
context_sha256: 76719a21d9257329c3190730737a4f92bac98e83ae49d8ee887f2bb4e5112847
generated_at: 2026-12-29T05:12:48.712541+00:00
model: claude-code:claude-sonnet-5-5
---

# src/app/development-doubles.ts

## Purpose
This file is the one runtime path from `src/` into `scenarios/`. When a process boots with `NODE_ENV=development`, it loads the development doubles from `scenarios/support/development-doubles.ts`. This replaces a per-script `--import`. The load is a runtime `import()` because the production image has no `scenarios/`. A static import would break the build and the `src-cannot-reach-scenarios` rule.

## Key elements
- `DEVELOPMENT_DOUBLES_PATH` is the string `'scenarios/support/development-doubles.ts'`, relative to the working directory. It is a literal on purpose, because depcruise, knip and tsc can't follow the computed path used at load time.
- `loadDevelopmentDoubles(): Promise<void>` does the loading:
  - If `nodeEnvironment()` is not `'development'`, it resolves immediately and registers nothing.
  - In development, it joins `process.cwd()` with the path and checks the file with `access`.
  - If the file is missing, it throws an `Error` saying the image has no `scenarios/` and that production should use `NODE_ENV=production`.
  - If the file exists, it dynamically `import()`s it and resolves to `undefined`.

## Relationships
- `src/main.ts` and `scripts/run-script.ts` are the only intended callers, as the module doc states. `src/worker.ts` is also a graph neighbor, but the file content doesn't show it calling this module.
- `src/infrastructure/runtime/config.ts` provides `nodeEnvironment()`, which decides whether to load anything.
- `tests/unit/app/development-doubles.test.ts` asserts that `DEVELOPMENT_DOUBLES_PATH` still names a real file. `tests/unit/scripts/run-script.test.ts` is a neighbor through `run-script.ts`.

## Notes
- Outside development, nothing is loaded. Jest registers its own doubles through `tests/support/setup.ts`, and production has none.
- The dynamic import uses a computed absolute path. The comment says tsx and ts-jest both resolve a bare `.ts` path.
- Running the production image with `NODE_ENV=development` fails at boot with the error above.
- Design docs: `docs/build/test-doubles.md#the-door-node-env-development`.
