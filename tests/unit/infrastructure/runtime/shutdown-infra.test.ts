/**
 * `shutdownInfra` — the order the stores close in. Every adapter is stubbed: what is under test is
 * the sequence, which a real adapter would only hide.
 */
import { shutdownInfra, SHUTDOWN_SHARES } from '@infrastructure/runtime/server-lifecycle';
import { serverConfig } from '@infrastructure/runtime/config';
import { stopQueue } from '@infrastructure/adapters/queue';
import { stopPubSub } from '@infrastructure/adapters/pubsub';
import { stopDatabase } from '@infrastructure/runtime/database';
import { settleIdempotencyMarks } from '@infrastructure/http/middlewares/idempotency';

jest.mock('@infrastructure/adapters/queue', () => ({ __esModule: true, stopQueue: jest.fn() }));
jest.mock('@infrastructure/runtime/database', () => ({
    __esModule: true,
    stopDatabase: jest.fn()
}));
jest.mock('@infrastructure/adapters/cache', () => ({ __esModule: true, stopCache: jest.fn() }));
jest.mock('@infrastructure/adapters/pubsub', () => ({ __esModule: true, stopPubSub: jest.fn() }));
jest.mock('@infrastructure/http/middlewares/idempotency', () => ({
    __esModule: true,
    settleIdempotencyMarks: jest.fn(() => Promise.resolve())
}));
jest.mock('@infrastructure/adapters/limits-redis', () => ({
    __esModule: true,
    stopLimitsRedis: jest.fn()
}));
jest.mock('@infrastructure/i18n', () => ({
    __esModule: true,
    stopLocaleOverrideRefresh: jest.fn()
}));
jest.mock('@infrastructure/observability/analytics', () => ({
    __esModule: true,
    shutdownAnalytics: jest.fn()
}));
jest.mock('@infrastructure/runtime/otel-sdk', () => ({
    __esModule: true,
    shutdownTracing: jest.fn()
}));

/** What happened, in order, across the stubs under watch. */
let calls: string[];

beforeEach(() => {
    calls = [];
    jest.mocked(stopQueue).mockImplementation(() => {
        calls.push('queue stopped');
        return Promise.resolve();
    });
    jest.mocked(stopPubSub).mockImplementation(() => {
        calls.push('pub/sub stopped');
        return Promise.resolve();
    });
    jest.mocked(stopDatabase).mockImplementation(() => {
        calls.push('database stopped');
        return Promise.resolve();
    });
});

describe('shutdownInfra', () => {
    it("lets the caller's in-flight work finish before the queue and the database close", async () => {
        const settleInFlight = jest.fn(
            () =>
                new Promise<void>((resolve) =>
                    setTimeout(() => {
                        calls.push('in-flight settled');
                        resolve();
                    }, 10)
                )
        );

        await shutdownInfra(undefined, settleInFlight);

        expect(calls).toEqual([
            'in-flight settled',
            'queue stopped',
            'pub/sub stopped',
            'database stopped'
        ]);
        expect(settleInFlight).toHaveBeenCalledWith(expect.any(Number));
    });

    it("lets the modules' settle finish, inside its share of the budget, before the queue closes", async () => {
        const settleModules = jest.fn(
            () =>
                new Promise<void>((resolve) =>
                    setTimeout(() => {
                        calls.push('modules settled');
                        resolve();
                    }, 10)
                )
        );

        await shutdownInfra(undefined, undefined, settleModules);

        expect(calls).toEqual([
            'modules settled',
            'queue stopped',
            'pub/sub stopped',
            'database stopped'
        ]);
        expect(settleModules).toHaveBeenCalledWith(
            serverConfig().NODE_GRACEFUL_SHUTDOWN_TIMEOUT_MS * SHUTDOWN_SHARES.modules
        );
    });

    it("lets the ledger's pending done-marks finish before the database closes", async () => {
        jest.mocked(settleIdempotencyMarks).mockImplementationOnce(() => {
            calls.push('marks settled');
            return Promise.resolve();
        });

        await shutdownInfra();

        expect(calls).toEqual([
            'marks settled',
            'queue stopped',
            'pub/sub stopped',
            'database stopped'
        ]);
    });

    it('closes the stores as before when there is no in-flight work to settle', async () => {
        await shutdownInfra();

        expect(calls).toEqual(['queue stopped', 'pub/sub stopped', 'database stopped']);
    });

    // A queue job can still publish a notification while it finishes; the publish must find its socket open.
    it('closes pub/sub after the queue drained and before the database goes', async () => {
        await shutdownInfra();

        expect(calls.indexOf('pub/sub stopped')).toBeGreaterThan(calls.indexOf('queue stopped'));
        expect(calls.indexOf('pub/sub stopped')).toBeLessThan(calls.indexOf('database stopped'));
    });
});
