---
source: src/app/development-doubles.ts
source_sha256: 8068f4f36e9a87d5aaca1b1d641c9a6936504460d521683fc02fb82b2ed01f52
context_sha256: 76719a21d9257329c3190730737a4f92bac98e83ae49d8ee887f2bb4e5112847
generated_at: 2026-12-29T05:59:54.933764+00:00
model: claude-code:claude-sonnet-5-5
---

# src/app/development-doubles.ts

## Purpose
This file is the single runtime entry point from `src/` into `scenarios/`. When a process boots with `NODE_ENV=development`, it loads the development doubles from here. This replaces a per-script `--import`. It uses a runtime `import()` because the production image has no `scenarios/` directory. A static import would break the build and the `src-cannot-reach-scenarios` rule.

## Key elements
- `DEVELOPMENT_DOUBLES_PATH`: the string `'scenarios/support/development-doubles.ts'`, relative to the working directory (the same rule `dotenv` uses for `.env`). It is a literal on purpose, because depcruise, knip and tsc cannot follow the computed path.
- `loadDevelopmentDoubles(): Promise<void>`:
  - If `nodeEnvironment()` is not `'development'`, it resolves immediately and registers nothing.
  - In development, it checks that `<cwd>/scenarios/support/development-doubles.ts` exists. If the file is missing, it throws an `Error` saying the image has no `scenarios/` and that production should run with `NODE_ENV=production`.
  - If the file exists, it dynamically `import()`s it and resolves with `undefined`.

## Relationships
- `src/infrastructure/runtime/config.ts`: provides `nodeEnvironment()`, which gates the load.
- `src/main.ts` and `scripts/run-script.ts`: the only documented callers. `src/worker.ts` is a graph neighbor, but this file doesn't mention it.
- `tests/unit/app/development-doubles.test.ts`: per the source comment, asserts that `DEVELOPMENT_DOUBLES_PATH` still names a real file.
- `tests/unit/scripts/run-script.test.ts`: a related test for the `run-script` caller.
- Jest does not use this path. It registers its own doubles through `tests/support/setup.ts`.

## Notes
- The path is imported with a computed `import(file)`. The comment says tsx and ts-jest both resolve a bare `.ts` path.
- Because of the missing-`scenarios/` error, running the production image with `NODE_ENV=development` fails at boot.
- Design details are in `docs/build/test-doubles.md#the-door-node-env-development`.
