---
source: jest.config.storage.js
source_sha256: 77bf2dd425fed06361ec1e244c7296c7d98026658f2d6635a86c0bf291ad477d
context_sha256: 8ea95f727d77948c02c8d90cb96666bb2427991c9f00ea2f2fd7d93634df776d
generated_at: 2026-12-14T06:56:26.614187+00:00
model: claude-code:claude-sonnet-5-5
---

# jest.config.storage.js

## Purpose
Jest configuration for the storage test suite, run with `npm run test:storage`. It derives from `jest.config.js` but overrides setup, scope, and timeout. The base defaults don't suit tests that run against a Garage (S3-compatible) container, and the base config ignores `tests/storage` so `npm test` doesn't need a container.

## Key elements
- **Export**: a single Jest config object (`module.exports`).
- **Inherited from base**: `preset`, `moduleNameMapper`, `transform`, `transformIgnorePatterns`, `cacheDirectory`, `testEnvironment`.
- **`setupFiles`**: only `tests/support/setup-environment.ts`. It sets env defaults with `??=`, has no imports and boots nothing. The image store's import chain needs the secrets it supplies.
- **`roots` / `testMatch`**: limited to `tests/storage` and `**/tests/storage/**/*.test.ts`.
- **`maxWorkers: 1`**: the cases share one Garage instance and its single-node layout, so they run serially.
- **`testTimeout: 60_000`**: pulling the Garage image and waiting for its layout takes longer than the default. Individual test files set their own timeouts.
- **`globalSetup`**: deliberately not set, because the store uses files and a bucket and never a database.

## Relationships
- **`jest.config.js`**: required as `base`, and the shared settings listed above are copied from it. That config ignores `tests/storage`, so this file is the only way to run those tests.

## Notes
- It deliberately avoids `tests/support/setup.ts`, which boots i18n and raises budgets the store doesn't use.
- Changes to the shared settings in `jest.config.js` carry over here, since they are read from `base` rather than duplicated.
