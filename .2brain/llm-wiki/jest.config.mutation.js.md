---
source: jest.config.mutation.js
source_sha256: 8125fe4f88f03c0a6fff70db26e41d06749af12a3e4edc198c943bd2ecf93117
context_sha256: 8ea95f727d77948c02c8d90cb96666bb2427991c9f00ea2f2fd7d93634df776d
generated_at: 2026-12-14T09:44:43.086540+00:00
model: claude-code:claude-sonnet-5-5
---

# jest.config.mutation.js

## Purpose
Jest config used only by Stryker (`npm run mutation`, `npm run mutation:full`). It takes `jest.config.js` and swaps ts-jest for `@swc/jest`, and it collapses the worker pool to one. ts-jest type-checks, and its LanguageService cache grows with every mutant until the worker is OOM-killed. swc only transpiles, so it retains nothing. `npm run ts-check` already checks the types once.

## Key elements
- **Export**: `module.exports` is the base config spread, with the overrides below.
- `preset: undefined`: removes the ts-jest preset, which installs the transform being replaced.
- `testEnvironment`: an absolute path, `path.join(__dirname, 'tests/support/test-environment.ts')`, instead of the base config's `<rootDir>/...` form.
- `maxWorkers: 1`: Stryker is already the pool, so the base config's `CPUs - 2` would be multiplied. `STRYKER_CONCURRENCY` in `.env` is the one knob for concurrency.
- `workerIdleMemoryLimit: undefined`: dropped with the pool. A limit left on a one-worker run stops jest running in band.
- `testTimeout: 120_000`: four times the base 30 s.
- `transform`: spreads `baseConfig.transform`, then replaces only the `^.+\.tsx?$` matcher with `@swc/jest`. Its options are `jsc.parser.syntax: 'typescript'`, `jsc.target: 'es2022'` and `module.type: 'commonjs'`.

## Relationships
- Requires `jest.config.js` and spreads it, so it inherits everything it doesn't override. Its `.js` transform entry (babel-jest, for the ESM-only `@scure`/`@noble`) is kept.
- It only overrides `preset`, `testEnvironment`, `maxWorkers`, `workerIdleMemoryLimit`, `testTimeout` and the TypeScript transform entry. Changes to other base settings flow through automatically.

## Notes
- The absolute `testEnvironment` path is needed because Stryker's jest-runner reads config with jest-config's `readInitialOptions`. That loader does not expand `<rootDir>`, so the token would reach `require.resolve` as a literal, unresolvable segment.
- The timeout is raised because instrumented code under per-test coverage runs slower. One timed-out test in Stryker's initial run fails the whole shard. The case that prompted this was a generated-input property test of a money rule. Hanging mutants are still caught by Stryker's own `timeoutMS`, independently of this setting.
- swc does no type-checking, so type errors will not surface in mutation runs.
