/**
 * @module
 * `scripts/ops/reencrypt.ts` through its real entry point: the walks it runs, the rows it logs and
 * the exit code it leaves. What each walk finds is the modules' own `reencrypt.test.ts`; here the
 * walks are stubbed, so only what the script does with their reports is under test.
 */

import { asStub } from '@tests/stub';
import { logger } from '@infrastructure/adapters/logger';
import type { ReencryptReport } from '@infrastructure/security/reencrypt';

/** The walks the stubbed module list holds, set by each case before the script is loaded. */
let mockWalks: ((dryRun: boolean) => Promise<ReencryptReport>)[] = [];

jest.mock('../../../../src/modules', () => ({
    get enabledModules() {
        return mockWalks.map((reencrypt) => ({ reencrypt }));
    }
}));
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

afterEach(() => {
    process.exitCode = ORIGINAL_EXIT_CODE;
    process.argv = ORIGINAL_ARGV;
    jest.clearAllMocks();
});

/**
 * Loads the script as `npm run tool -- reencrypt <flags>` would, in a fresh module registry so
 * each case runs it once, and waits for its cleanup, the last thing it does.
 *
 * @param flags - the arguments after the script's name
 * @returns what it logged at info level
 */
const runWith = async (flags: string[] = []): Promise<Record<string, unknown>[]> => {
    process.argv = [...ORIGINAL_ARGV.slice(0, 2), ...flags];
    await jest.isolateModulesAsync(async () => {
        const { stopDatabase } = await import('@infrastructure/runtime/database');
        await import('../../../../scripts/ops/reencrypt');
        for (let waited = 0; jest.mocked(stopDatabase).mock.calls.length === 0; waited += 1) {
            if (waited > 200) throw new Error('the script never reached its cleanup');
            await new Promise((resolve) => {
                setImmediate(resolve);
            });
        }
    });
    return jest
        .mocked(logger.info)
        .mock.calls.map(([entry]) => asStub<Record<string, unknown>>(entry));
};

describe('scripts/ops/reencrypt.ts --dry-run', () => {
    it('logs the counts as rows and exits 0 when every value is readable', async () => {
        const walk = jest.fn((_dryRun: boolean) =>
            Promise.resolve({
                found: { 'users.twoFactorMethods.secret': { abc123: 2 } },
                rewritten: 0,
                skipped: 0,
                unreadable: []
            })
        );
        mockWalks = [walk];

        const [entry] = await runWith(['--dry-run']);

        expect(walk).toHaveBeenCalledWith(true);
        expect(entry).toMatchObject({
            dryRun: true,
            rewritten: 0,
            skipped: 0,
            found: [{ field: 'users.twoFactorMethods.secret', label: 'abc123', count: 2 }],
            unreadable: []
        });
        // Field names are values of a row, never keys of the object: a key containing `secret` would be redacted.
        expect(Object.keys(entry)).not.toContain('users.twoFactorMethods.secret');
        expect(process.exitCode).toBe(ORIGINAL_EXIT_CODE);
    });

    it('lists what no ring key opens and exits 1', async () => {
        mockWalks = [
            () =>
                Promise.resolve({
                    found: { 'users.phone': { unknown: 1 } },
                    rewritten: 0,
                    skipped: 0,
                    unreadable: [{ field: 'users.phone', documentId: '64b000000000000000000001' }]
                })
        ];

        const [entry] = await runWith(['--dry-run']);

        expect(entry.unreadable).toEqual([
            { field: 'users.phone', documentId: '64b000000000000000000001' }
        ]);
        expect(process.exitCode).toBe(1);
    });
});

describe('scripts/ops/reencrypt.ts', () => {
    it('logs the rewritten and skipped values of every walk, summed', async () => {
        const first = jest.fn((_dryRun: boolean) =>
            Promise.resolve({ found: {}, rewritten: 2, skipped: 1, unreadable: [] })
        );
        const second = jest.fn((_dryRun: boolean) =>
            Promise.resolve({ found: {}, rewritten: 1, skipped: 1, unreadable: [] })
        );
        mockWalks = [first, second];

        const [entry] = await runWith();

        expect(first).toHaveBeenCalledWith(false);
        expect(second).toHaveBeenCalledWith(false);
        // The whole entry: counts, and no value or key of what was left.
        expect(entry).toEqual({
            message: 'Re-encryption finished.',
            dryRun: false,
            rewritten: 3,
            skipped: 2,
            found: [],
            unreadable: []
        });
        expect(process.exitCode).toBe(ORIGINAL_EXIT_CODE);
    });
});
