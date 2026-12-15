---
source: jest.config.storage.js
source_sha256: 77bf2dd425fed06361ec1e244c7296c7d98026658f2d6635a86c0bf291ad477d
context_sha256: 8ea95f727d77948c02c8d90cb96666bb2427991c9f00ea2f2fd7d93634df776d
generated_at: 2026-12-14T09:44:51.441132+00:00
model: claude-code:claude-sonnet-5-5
---

# jest.config.storage.js

## Purpose
Jest configuration for the storage test suite, run via `npm run test:storage`. It reuses most of the base config but overrides setup, timeout, and concurrency because the defaults in `jest.config.js` don't suit tests that run against a Garage (S3-compatible) container.

## Key elements
- **Exported config object** (`module.exports`) with:
  - `preset`, `moduleNameMapper`, `transform`, `transformIgnorePatterns`, `cacheDirectory`, `testEnvironment`: copied directly from `jest.config.js`.
  - `setupFiles`: only `tests/support/setup-environment.ts`, which sets plain `??=` env defaults with no imports. The image store's import chain needs the secrets it supplies.
  - `roots` / `testMatch`: limited to `tests/storage` and `**/tests/storage/**/*.test.ts`.
  - `maxWorkers: 1`: cases share one Garage instance and its single-node layout.
  - `testTimeout: 60_000`: pulling a Garage image and waiting for its layout takes longer than the default. Test files set their own timeouts.
- No `globalSetup`: the store works with files and a bucket, never a database.

## Relationships
- **`jest.config.js`**: imported via `require` as `base`. The listed fields are inherited from it. That file ignores `tests/storage`, so `npm test` doesn't need a container.

## Notes
- It deliberately avoids `tests/support/setup.ts`, which boots i18n and raises budgets the store doesn't use.
- Changes to the base config's shared fields (preset, transform, mapper, cache) propagate here automatically. Anything else must be set explicitly in this file.
