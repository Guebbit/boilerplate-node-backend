---
source: jest.config.js
source_sha256: 474e6a52a0c467f02ac3e3065c3e1c1336e484fe21c8c2a68cff24fd1f91928b
context_sha256: 6b06ac76578545371f16bb083650a01e84f5bb8f41cf7d8db119c8925be274b0
generated_at: 2026-12-14T06:56:02.358150+00:00
model: claude-code:claude-sonnet-5-5
---

# jest.config.js

## Purpose
Jest configuration for the unit test run, and the base that the other Jest configs extend. It is a `.js` file rather than JSON so its settings can carry comments. Coverage is not measured. The mutation score is the test-quality metric.

## Key elements
- **`process.env.DOTENV_PATH`**: set at top level to a path that cannot exist, under `tests/support/`. Because of this, `dotenv/config` (imported by `src/app.ts`) never loads a developer's `.env` in workers or spawned children.
- **`readEnvFile` / `envFileValues`**: read `.env` once with `util.parseEnv`, without merging it into `process.env`. It returns `{}` when no `.env` exists.
- **`DEPTH_KNOBS`**: an allowlist (`TEST_FUZZ_RUNS`, `TEST_PROPERTY_RUNS`, `TEST_RACE_SIZE`) promoted from `.env` into `process.env` with `??=`, so a variable already set in the environment wins. This is the only way the values reach Jest workers.
- **`DEFAULT_MAX_WORKERS` (2) / `DEFAULT_WORKER_MEMORY_MB` (1400)**: conservative fallbacks for a bare `npx jest`.
- **`fromEnvironment(name, fallback)`**: resolves a positive integer from the real environment first, then `.env`, then the fallback. It is used for `JEST_WORKERS` and `JEST_WORKER_MEMORY_MB`.
- **Exported config**:
  - Uses the `ts-jest` preset with a custom `testEnvironment` (`tests/support/test-environment.ts`).
  - `testMatch` is `**/tests/**/*.test.ts`, with a 30s timeout.
  - `globalSetup`, `globalTeardown`, `setupFiles` and `setupFilesAfterEnv` point into `tests/support/`. The after-env files are the file sandbox, the environment reset, and fail-on-undeclared-warning.
  - `cacheDirectory` defaults to a Jest cache folder under `node_modules`. `JEST_CACHE_DIRECTORY` overrides it.
  - `workerIdleMemoryLimit` is set only when `maxWorkers > 1`.
  - `transform` uses ts-jest with `tsconfig.jest.json`, ignoring diagnostic code 151002. `.js`/`.jsx` files go through babel-jest with the CommonJS modules plugin.
  - `transformIgnorePatterns` lets `@mdit-vue` and `sitemap` through for transformation.
  - `moduleNameMapper` has aliases (`@api`, `@types`, `@tests`, `@app`, `@infrastructure`, `@kernel`, `@modules`, `@domain-primitives`, `@scenarios`) and a stub for the `sitemap` package's `xmllint` module.

## Relationships
- `jest.config.replicas.js`, `jest.config.broker.js` and `jest.config.storage.js` run their own suites. This file excludes `tests/replicas/`, `tests/broker/` and `tests/storage/` through `testPathIgnorePatterns` so the main run skips them.
- `jest.config.replicas.js` extends this file but runs no `globalSetup` or `setupFiles`. That is why the `DOTENV_PATH` and depth-knob handling sits at the top level of this file.
- `jest.config.mutation.js` extends this file. It narrows `maxWorkers` after spreading it, so it must also drop `workerIdleMemoryLimit`.

## Notes
- Do not use an empty string for `DOTENV_PATH`. dotenv treats it as unset and falls back to `.env`.
- Do not replace `parseEnv` with `process.loadEnvFile()`. That would merge the real rate limits into `process.env` before `tests/support/setup.ts` can raise them, and concurrency suites would get 429s.
- A one-worker run must leave `workerIdleMemoryLimit` undefined. Otherwise Jest skips its in-band path, and a run once reported nothing for 87 minutes.
- The file is CommonJS, so it cannot import an ESM machine-budget module. This is why it uses fixed small defaults. Worker counts and memory limits passed on the command line take precedence over these defaults.
- The `xmllint` stub in `moduleNameMapper` matches the specifier, not the importer, so it applies to any package that imports it. Only `sitemap` does today.
