/**
 * What the live entry adds to a restore (`scenarios/support/demo.ts`'s broker gate and its Redis
 * counter clear), against a real database and a recording gate instead of a broker.
 *
 * The broker itself is proven in `tests/broker/live-broker.test.ts`; this file proves WHEN the
 * gate is asked: the wait before the first snapshot, the empty before every restore.
 */

import express from 'express';
import request from 'supertest';
import { setupTestDb } from '@tests/setup-test-db';
import { setEnvironment } from '@tests/environment';
import { installDemo, BrokerUnavailableError, type BrokerGate } from '@scenarios/support/demo';
import { resolveJobs } from '@kernel/registry';
import { enabledModules } from '../../../src/modules';

/** What happened, in order: the gate's calls and the snapshot / restore writes between them. */
const mockEvents: string[] = [];

/** The Redis URL each counter clear was asked to reach. */
const mockClearedCounters: (string | undefined)[] = [];

jest.mock('@scenarios/support/database-snapshot', () => {
    const actual = jest.requireActual<typeof import('@scenarios/support/database-snapshot')>(
        '@scenarios/support/database-snapshot'
    );

    return {
        ...actual,
        captureDatabase: () => {
            mockEvents.push('capture');
            return actual.captureDatabase();
        },
        restoreDatabaseCopy: (copy: Parameters<typeof actual.restoreDatabaseCopy>[0]) => {
            mockEvents.push('write');
            return actual.restoreDatabaseCopy(copy);
        }
    };
});

jest.mock('@infrastructure/http/middlewares/rate-limit-store', () => ({
    ...jest.requireActual<typeof import('@infrastructure/http/middlewares/rate-limit-store')>(
        '@infrastructure/http/middlewares/rate-limit-store'
    ),
    clearRateLimitCounters: (url: string | undefined) => {
        mockClearedCounters.push(url);
        return Promise.resolve({ status: 'cleared', deleted: 0 });
    }
}));

setupTestDb();

/** A gate that records its calls, and can be told to refuse the wait. */
const recordingGate = (quiesce: () => Promise<void> = () => Promise.resolve()): BrokerGate => ({
    quiesce: () => {
        mockEvents.push('quiesce');
        return quiesce();
    },
    purge: () => {
        mockEvents.push('purge');
        return Promise.resolve();
    }
});

/** A throwaway app carrying the control surface and the gate. */
const appWith = (gate?: BrokerGate) => {
    const app = express();
    app.use(express.json());
    installDemo(app, resolveJobs(enabledModules), gate);
    return app;
};

beforeEach(() => {
    mockEvents.length = 0;
    mockClearedCounters.length = 0;
});

/**
 * ONE case, because the steps are one history: `scenarios/support/demo.ts` keeps what it built in
 * module state (`copies`), so "the first restore builds, the next ones replay" cannot be split
 * into cases that pass in any order.
 */
describe('a restore with a broker gate', () => {
    it('waits for the broker once, empties it every time, and clears the Redis counters', async () => {
        setEnvironment({ NODE_RATE_LIMIT_REDIS_URL: 'redis://127.0.0.1:6379' });

        // 1. The broker never goes quiet: the restore fails and no snapshot is kept.
        const stuck = appWith(recordingGate(() => Promise.reject(new Error('queues not empty'))));
        await request(stuck).post('/__test/restore').send({ scenario: 'blank' }).expect(500);
        expect(mockEvents).toEqual(['quiesce']);

        // 2. It goes quiet: the next restore builds again, waits, snapshots, purges, writes.
        mockEvents.length = 0;
        const app = appWith(recordingGate());
        await request(app).post('/__test/restore').send({ scenario: 'blank' }).expect(204);
        expect(mockEvents).toEqual(['quiesce', 'capture', 'purge', 'write']);

        // 3. Replays of that copy: nothing to wait for, the broker is emptied before every write.
        mockEvents.length = 0;
        await request(app).post('/__test/restore').send({ scenario: 'blank' }).expect(204);
        await request(app).post('/__test/restore').send({ scenario: 'blank' }).expect(204);
        expect(mockEvents).toEqual(['purge', 'write', 'purge', 'write']);

        // 4. The in-memory demo passes no gate and touches no broker.
        mockEvents.length = 0;
        await request(appWith()).post('/__test/restore').send({ scenario: 'blank' }).expect(204);
        expect(mockEvents).toEqual(['write']);

        // 5. A broker that cannot be asked answers 503, and nothing is written over the shop.
        mockEvents.length = 0;
        const unreachable: BrokerGate = {
            quiesce: () => Promise.resolve(),
            purge: () =>
                Promise.reject(new BrokerUnavailableError('the management API did not answer'))
        };
        const refused = await request(appWith(unreachable))
            .post('/__test/restore')
            .send({ scenario: 'blank' });
        expect(refused.status).toBe(503);
        expect(refused.body.errors[0].message).toContain('management API');
        expect(mockEvents).not.toContain('write');

        // 6. The four restores that completed cleared the counters the deployment configured, by its URL.
        expect(mockClearedCounters).toEqual(
            Array.from({ length: 4 }, () => 'redis://127.0.0.1:6379')
        );
    });
});
