/**
 * @module
 * `scripts/ops/run-job.ts` through its real entry point: a job that used a Redis must leave no
 * connection open, or its process never ends. The adapters are the real ones, over a stub Redis
 * client; the job is a stub too, because no job of this tier reads the cache or charges a budget.
 */
import { setEnvironment } from '@tests/environment';

/** The cache client's `close`. */
const mockCacheClose = jest.fn().mockResolvedValue(undefined);

/** The rate-limit client's `close`. */
const mockLimitsClose = jest.fn().mockResolvedValue(undefined);

/** The stub job's work, set by each case before the script is loaded. */
let mockRun: () => Promise<unknown>;

/** Node's `parseArgs` defaults to the runner's own arguments, not to the ones a case sets here. */
jest.mock('node:util', () => {
    const actual = jest.requireActual<typeof import('node:util')>('node:util');
    return {
        ...actual,
        parseArgs: (config: object) => actual.parseArgs({ args: process.argv.slice(2), ...config })
    };
});
jest.mock('redis', () => ({
    createClient: ({ url }: { url: string }) => ({
        on: jest.fn(),
        connect: jest.fn().mockResolvedValue(undefined),
        get: jest.fn().mockResolvedValue(null),
        sendCommand: jest.fn().mockResolvedValue('OK'),
        // One `close` per instance, told apart by the port `beforeEach` gives the limits one.
        close: url.endsWith(':6380') ? mockLimitsClose : mockCacheClose,
        isReady: true
    })
}));
jest.mock('../../../../src/app/jobs', () => ({
    appJobs: [{ name: 'read:cache', connectFirst: false, run: () => mockRun() }]
}));
jest.mock('../../../../src/modules', () => ({ enabledModules: [] }));
jest.mock('@infrastructure/runtime/database', () => ({
    startJob: jest.fn().mockResolvedValue(undefined),
    stopDatabase: jest.fn().mockResolvedValue(undefined)
}));
jest.mock('@infrastructure/persistence/lease', () => ({
    recordJobOutcome: jest.fn().mockResolvedValue(undefined)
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
    setEnvironment({
        NODE_REDIS_URL: 'redis://localhost:6379',
        NODE_REDIS_CACHE_ENABLED: '1',
        NODE_RATE_LIMIT_REDIS_URL: 'redis://localhost:6380'
    });
});

afterEach(() => {
    process.exitCode = ORIGINAL_EXIT_CODE;
    process.argv = ORIGINAL_ARGV;
    jest.clearAllMocks();
});

/**
 * Loads the script as `npm run job read:cache` would, in a fresh module registry, and waits for the
 * client the case is about to be closed.
 *
 * @param work - what the job does
 * @param close - the `close` that must be called
 */
const runJob = (work: () => Promise<unknown>, close: jest.Mock): Promise<void> => {
    process.argv = [...ORIGINAL_ARGV.slice(0, 2), 'read:cache'];
    mockRun = work;
    return jest.isolateModulesAsync(async () => {
        await import('../../../../scripts/ops/run-job');
        for (let waited = 0; close.mock.calls.length === 0; waited += 1) {
            if (waited > 200) throw new Error('the job never closed its Redis connection');
            await new Promise((resolve) => {
                setImmediate(resolve);
            });
        }
    });
};

/**
 * A job's work that reads the cache.
 *
 * @param outcome - what it does once it has read
 */
const readingTheCache = (outcome: () => Promise<unknown>) => () =>
    import('@infrastructure/adapters/cache')
        .then(({ getCacheValue }) => getCacheValue('any'))
        .then(outcome);

describe('scripts/ops/run-job.ts, a job that used the cache', () => {
    it('closes the cache connection after a success', async () => {
        await runJob(
            readingTheCache(() => Promise.resolve()),
            mockCacheClose
        );

        expect(mockCacheClose).toHaveBeenCalledTimes(1);
        expect(process.exitCode).toBe(ORIGINAL_EXIT_CODE);
    });

    it('closes it after a failure too, and exits 1', async () => {
        const failing = readingTheCache(() => Promise.reject(new Error('the work failed')));
        await runJob(failing, mockCacheClose);

        expect(mockCacheClose).toHaveBeenCalledTimes(1);
        expect(process.exitCode).toBe(1);
    });
});

describe('scripts/ops/run-job.ts, a job that used the rate-limit Redis', () => {
    it('closes that connection too', async () => {
        await runJob(
            () =>
                import('@infrastructure/adapters/limits-redis').then(({ claimLimitsKey }) =>
                    claimLimitsKey('any', 1)
                ),
            mockLimitsClose
        );

        expect(mockLimitsClose).toHaveBeenCalledTimes(1);
        expect(process.exitCode).toBe(ORIGINAL_EXIT_CODE);
    });
});
