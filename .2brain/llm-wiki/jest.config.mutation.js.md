---
source: jest.config.mutation.js
source_sha256: 8125fe4f88f03c0a6fff70db26e41d06749af12a3e4edc198c943bd2ecf93117
context_sha256: 8ea95f727d77948c02c8d90cb96666bb2427991c9f00ea2f2fd7d93634df776d
generated_at: 2026-12-14T06:56:17.167376+00:00
model: claude-code:claude-sonnet-5-5
---

# jest.config.mutation.js

## Purpose
A Jest config used only by Stryker mutation runs (`npm run mutation`, `npm run mutation:full`). It takes `jest.config.js` and swaps ts-jest for swc, and it limits Jest to one worker. ts-jest type-checks, and its LanguageService cache grows with every mutant until the worker is OOM-killed. swc only transpiles, so it retains nothing. Types are already checked once by `npm run ts-check`.

## Key elements
The module exports the base config with these overrides:
- `preset: undefined`: removes the ts-jest preset that installs the transform being replaced.
- `testEnvironment`: an absolute path built with `path.join(__dirname, 'tests/support/test-environment.ts')`.
- `maxWorkers: 1`: Stryker is already the pool, so the base config's `CPUs - 2` would multiply with it. `STRYKER_CONCURRENCY` in `.env` is the one knob for concurrency.
- `workerIdleMemoryLimit: undefined`: the base config only sets this for more than one worker. A limit left on a one-worker run stops Jest running in band.
- `testTimeout: 120_000`: four times the base 30 s. Instrumented code under per-test coverage runs slower, and one timeout in Stryker's initial run fails the whole shard. Stryker's own `timeoutMS` still catches hanging mutants.
- `transform`: spreads `baseConfig.transform` first, so the `.js` babel-jest entry (for ESM-only `@scure`/`@noble`) survives. It then replaces only the `^.+\.tsx?$` matcher with `@swc/jest`. That entry uses the TypeScript parser, `target: 'es2022'` and `module: { type: 'commonjs' }`.

## Relationships
- Imports and spreads `jest.config.js`, and overrides only the fields listed above. Everything else comes from that base config.

## Notes
- The absolute `testEnvironment` path is deliberate. Stryker's jest-runner reads config with jest-config's `readInitialOptions`, which does not expand `<rootDir>`. The base config's `<rootDir>/tests/support/test-environment.ts` therefore never resolves under Stryker.
- swc does no type-checking, so type errors will not surface in mutation runs.
- The 120 s timeout was measured on 2026-10-07, when the generated-input property test of a money rule timed out in the initial run.
