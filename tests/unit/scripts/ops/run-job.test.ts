/**
 * @module
 * `scripts/ops/run-job.ts` through its real entry point: a job that used the cache must leave no
 * connection open, or its process never ends. The cache adapter is the real one, over a stub Redis
 * client; the job is a stub too, because no job of this tier reads the cache.
 */
import { setEnvironment } from '@tests/environment';

/** The stub client's `close`. */
const mockClose = jest.fn().mockResolvedValue(undefined);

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
    createClient: () => ({
        on: jest.fn(),
        connect: jest.fn().mockResolvedValue(undefined),
        get: jest.fn().mockResolvedValue(null),
        close: mockClose,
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
    setEnvironment({ NODE_REDIS_URL: 'redis://localhost:6379', NODE_REDIS_CACHE_ENABLED: '1' });
});

afterEach(() => {
    process.exitCode = ORIGINAL_EXIT_CODE;
    process.argv = ORIGINAL_ARGV;
    jest.clearAllMocks();
});

/**
 * Loads the script as `npm run job read:cache` would, in a fresh module registry, and waits for the
 * Redis client to be closed.
 *
 * @param outcome - what the job does once it has read the cache
 */
const runJob = (outcome: () => Promise<unknown>): Promise<void> => {
    process.argv = [...ORIGINAL_ARGV.slice(0, 2), 'read:cache'];
    mockRun = () =>
        import('@infrastructure/adapters/cache')
            .then(({ getCacheValue }) => getCacheValue('any'))
            .then(outcome);
    return jest.isolateModulesAsync(async () => {
        await import('../../../../scripts/ops/run-job');
        for (let waited = 0; mockClose.mock.calls.length === 0; waited += 1) {
            if (waited > 200) throw new Error('the job never closed its cache connection');
            await new Promise((resolve) => {
                setImmediate(resolve);
            });
        }
    });
};

describe('scripts/ops/run-job.ts, a job that used the cache', () => {
    it('closes the cache connection after a success', async () => {
        await runJob(() => Promise.resolve());

        expect(mockClose).toHaveBeenCalledTimes(1);
        expect(process.exitCode).toBe(ORIGINAL_EXIT_CODE);
    });

    it('closes it after a failure too, and exits 1', async () => {
        await runJob(() => Promise.reject(new Error('the work failed')));

        expect(mockClose).toHaveBeenCalledTimes(1);
        expect(process.exitCode).toBe(1);
    });
});
