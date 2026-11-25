/**
 * The storage suite's own runner — `npm run test:storage`.
 *
 * Same reasoning as `jest.config.broker.js`: the defaults in `jest.config.js` are wrong here.
 *
 *   `setupFiles`     only `tests/support/setup-environment.ts`: plain `??=` env defaults, no imports,
 *                    so it boots nothing. The image store's import chain asks for the secrets it
 *                    supplies. NOT `tests/support/setup.ts`, which boots i18n and raises budgets the
 *                    store never touches.
 *   `globalSetup`    none: the store reads and writes files and a bucket, never a database.
 *   `testTimeout`    60s. Pulling a Garage image and waiting for its layout is longer than the
 *                    default; the files set their own.
 *
 * `jest.config.js` ignores `tests/storage` so `npm test` stays free of a container.
 */

const base = require('./jest.config.js');

module.exports = {
    preset: base.preset,
    moduleNameMapper: base.moduleNameMapper,
    transform: base.transform,
    transformIgnorePatterns: base.transformIgnorePatterns,
    // Same on-disk cache as the base config, see its comment.
    cacheDirectory: base.cacheDirectory,
    testEnvironment: base.testEnvironment,
    setupFiles: ['<rootDir>/tests/support/setup-environment.ts'],
    roots: ['<rootDir>/tests/storage'],
    testMatch: ['**/tests/storage/**/*.test.ts'],
    // One at a time: the cases share one Garage and its single-node layout.
    maxWorkers: 1,
    testTimeout: 60_000
};
