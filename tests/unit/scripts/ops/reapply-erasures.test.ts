/**
 * @module
 * `scripts/ops/reapply-erasures.ts` through its real entry point: a replay that used the cache must
 * leave no connection open, or its process never ends. The cache adapter is the real one, over a stub
 * Redis client. What the replay does is the `account` module's own test.
 */
import { setEnvironment } from '@tests/environment';

/** The stub client's `close`. */
const mockClose = jest.fn().mockResolvedValue(undefined);

jest.mock('redis', () => ({
    createClient: () => ({
        on: jest.fn(),
        connect: jest.fn().mockResolvedValue(undefined),
        get: jest.fn().mockResolvedValue(null),
        close: mockClose,
        isReady: true
    })
}));
jest.mock('../../../../src/modules/account/services/erasure-ledger', () => ({
    reapplyErasures: () =>
        import('@infrastructure/adapters/cache')
            .then(({ getCacheValue }) => getCacheValue('any'))
            // A failure, so the script skips its one-second wait for the audit row.
            .then(() => {
                throw new Error('the replay failed');
            })
}));
jest.mock('../../../../src/modules', () => ({
    enabledModules: [],
    enabledModuleDirectories: () => []
}));
jest.mock('@infrastructure/i18n', () => ({ bootI18n: jest.fn().mockResolvedValue(undefined) }));
jest.mock('@infrastructure/runtime/database', () => ({
    startJob: jest.fn().mockResolvedValue(undefined),
    stopDatabase: jest.fn().mockResolvedValue(undefined)
}));
jest.mock('@infrastructure/adapters/logger', () => ({
    logger: { info: jest.fn(), warn: jest.fn(), error: jest.fn(), debug: jest.fn() }
}));
// The environment gate and the development doubles are `run-script.test.ts`'s.
jest.mock('@app/config', () => ({ assertProcessConfig: jest.fn() }));
jest.mock('@app/development-doubles', () => ({
    loadDevelopmentDoubles: jest.fn().mockResolvedValue(undefined)
}));

/** The exit code and argv as found, put back after each case. */
const ORIGINAL_EXIT_CODE = process.exitCode;

/** The process arguments as found. */
const ORIGINAL_ARGV = process.argv;

beforeEach(() => {
    setEnvironment({ NODE_REDIS_URL: 'redis://localhost:6379', NODE_REDIS_CACHE_ENABLED: '1' });
});

afterEach(() => {
    process.exitCode = ORIGINAL_EXIT_CODE;
    process.argv = ORIGINAL_ARGV;
    jest.clearAllMocks();
});

it('closes the cache connection when the replay fails, and exits 1', async () => {
    process.argv = [...ORIGINAL_ARGV.slice(0, 2), '--since', '2026-05-01T00:00:00Z'];

    await jest.isolateModulesAsync(async () => {
        await import('../../../../scripts/ops/reapply-erasures');
        for (let waited = 0; mockClose.mock.calls.length === 0; waited += 1) {
            if (waited > 200) throw new Error('the script never closed its cache connection');
            await new Promise((resolve) => {
                setImmediate(resolve);
            });
        }
    });

    expect(mockClose).toHaveBeenCalledTimes(1);
    expect(process.exitCode).toBe(1);
});
