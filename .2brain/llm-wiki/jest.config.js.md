---
source: jest.config.js
source_sha256: 509e1bdfc1c14594804489f937233a58e15b71788ad2c794ab8f9866b1bec700
context_sha256: 6b06ac76578545371f16bb083650a01e84f5bb8f41cf7d8db119c8925be274b0
generated_at: 2026-12-14T09:44:31.107358+00:00
model: claude-code:claude-sonnet-5-5
---

# jest.config.js

## Purpose

Jest configuration for the unit test run, and the base that the other jest configs extend. It is a `.js` file rather than JSON so its settings can carry comments. Coverage is not measured; the mutation score is the test-quality metric.

## Key elements

- **`process.env.DOTENV_PATH` override**: set at top level to a nonexistent path under `tests/support`. This makes `dotenv/config` (imported by `src/app.ts`) a no-op in workers and spawned children, so a developer's `.env` is never loaded.
- **`readEnvFile()` / `envFileValues`**: reads `.env` once with `util.parseEnv`, without merging it into `process.env`. It returns `{}` if the file is absent.
- **`DEPTH_KNOBS`**: an allowlist (`TEST_FUZZ_RUNS`, `TEST_PROPERTY_RUNS`, `TEST_RACE_SIZE`) promoted from `.env` into `process.env` with `??=`. A variable already set in the environment is therefore not overwritten. The harness reads them in `tests/support/knobs.ts`.
- **`fromEnvironment(name, fallback)`**: resolves a positive integer from the real environment, then `.env`, then the fallback.
- **`maxWorkers`**: `JEST_WORKERS`, defaulting to `DEFAULT_MAX_WORKERS` (2).
- **`workerIdleMemoryLimit`**: `JEST_WORKER_MEMORY_MB` (default 1400 MB). It is `undefined` when `maxWorkers` is 1.
- **Exported config**:
  - `ts-jest` preset.
  - Cache directory `JEST_CACHE_DIRECTORY` or the default cache location under `node_modules`.
  - `clearMocks`.
  - Custom `testEnvironment` (`tests/support/test-environment.ts`).
  - `testMatch` of `**/tests/**/*.test.ts`.
  - `globalSetup` and `globalTeardown`.
  - `setupFiles`, plus `setupFilesAfterEnv` for the file sandbox, environment reset and fail-on-warning.
  - 30 s `testTimeout`.
  - A `ts-jest` transform using `tsconfig.jest.json`, with diagnostic code 151002 ignored.
  - A `babel-jest` transform for JS files, using the CommonJS modules plugin.
  - `transformIgnorePatterns` carved open for ESM-only packages: `@scure`, `@noble`, `@mdit-vue`, `jose`, `oauth4webapi`, `openid-client` and `sitemap`.
  - `moduleNameMapper` aliases: `@api`, `@types`, `@tests`, `@app`, `@infrastructure`, `@kernel`, `@modules`, `@domain-primitives` and `@scenarios`. It also stubs `sitemap`'s xmllint module.

## Relationships

- `jest.config.replicas.js`, `jest.config.broker.js` and `jest.config.storage.js` run suites that this config excludes through `testPathIgnorePatterns` (`tests/replicas/`, `tests/broker/`, `tests/storage/`).
- The comments state that `jest.config.replicas.js` extends this file but runs no `setupFiles` or `globalSetup`. That is why the `DOTENV_PATH` override and the depth-knob promotion happen at top level.
- `jest.config.mutation.js` extends this config. The comments say a config that narrows `maxWorkers` after spreading this one must also drop `workerIdleMemoryLimit`, with `jest.config.mutation.js` as the example.

## Notes

- Worker count and memory limits set on the command line by `scripts/testing/run-suite.ts` (via `machine-budget.ts`) override the values here. The defaults only apply to bare `npx jest` runs. This file is CommonJS and cannot import that ESM module.
- `workerIdleMemoryLimit` must stay `undefined` for single-worker runs. Otherwise Jest skips its implicit in-band path, and a past run reported nothing for 87 minutes.
- The memory default is deliberately above a worker's steady-state baseline. Below it, workers restart after every test file.
- `DOTENV_PATH` must be a nonexistent path rather than an empty string, because dotenv treats an empty value as unset and falls back to `.env`.
- `.env` is parsed rather than loaded with `process.loadEnvFile()`, because merging it would put the real rate limits in place before `tests/support/setup.ts` can raise them.
- Jest warns on unrecognised config keys, which is why explanations live in comments rather than extra keys.
