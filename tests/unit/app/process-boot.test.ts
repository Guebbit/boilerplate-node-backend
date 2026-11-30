/**
 * `bootProcess` and `createStop`: what the web process and the worker process share.
 *
 * The order is the behaviour: translations load before the validation messages that resolve
 * through them, and the stores connect before anything reads them.
 */
import type { Server } from 'node:http';
import type { AppModule } from '@kernel/registry';
import { asStub } from '@tests/stub';

/** The steps that ran, in order. */
const calls: string[] = [];

/** Records `name` and resolves, for a step that returns a promise. */
const step = (name: string) => () => {
    calls.push(name);
    return Promise.resolve();
};

/** The lifecycle's teardown, recorded rather than run. */
const shutdownInfra = jest.fn(
    (
        _server?: Server,
        _settleInFlight?: (timeoutMs: number) => Promise<void>,
        _settleModules?: (timeoutMs: number) => Promise<void>
    ) => Promise.resolve()
);

jest.mock('@infrastructure/runtime/database', () => ({ start: step('database') }));
jest.mock('@infrastructure/adapters/cache', () => ({ startCache: step('cache') }));
jest.mock('@infrastructure/adapters/queue', () => ({ startQueue: step('queue') }));
jest.mock('@infrastructure/http/validation-messages', () => ({
    registerValidationMessages: () => calls.push('validation-messages')
}));
jest.mock('../../../src/app/boot-rendering', () => ({ bootRendering: step('rendering') }));
jest.mock('../../../src/app/workers', () => ({
    registerImageWriteback: () => calls.push('writeback')
}));
jest.mock('@infrastructure/i18n', () => ({
    isLocaleOverrideAvailable: () => true,
    startLocaleOverrideRefresh: () => calls.push('locale-refresh')
}));
jest.mock('../../../src/app/jobs', () => ({
    appJobs: [{ name: 'sweep:app', staleAfter: 1800 }]
}));
jest.mock('../../../src/modules', () => ({
    enabledModules: [{ name: 'sample', jobs: [{ name: 'sweep:module', staleAfter: 'none' }] }]
}));
jest.mock('@infrastructure/runtime/server-lifecycle', () => ({ shutdownInfra }));
jest.mock('@infrastructure/runtime/settle', () => ({ settleWithin: () => Promise.resolve() }));
jest.mock('@kernel/outbox', () => ({ settleOutboxNudges: () => Promise.resolve() }));

import { metricsRegistry } from '@infrastructure/observability/metrics-registry';
import { bootProcess, createStop } from '@app/process-boot';

beforeEach(() => {
    calls.length = 0;
    jest.clearAllMocks();
});

describe('bootProcess', () => {
    it('connects the stores, then renders, then registers the messages that read the copy', async () => {
        await bootProcess();

        expect(calls).toEqual([
            'database',
            'cache',
            'queue',
            'writeback',
            'rendering',
            'locale-refresh',
            'validation-messages'
        ]);
    });

    it('exports every job’s stale threshold, the app’s and each module’s, +Inf for an opt-out', async () => {
        await bootProcess();

        const series = await metricsRegistry.getSingleMetricAsString('job_stale_after_seconds');
        expect(series).toContain('job_stale_after_seconds{task="sweep:app"} 1800');
        expect(series).toContain('job_stale_after_seconds{task="sweep:module"} +Inf');
    });
});

describe('createStop', () => {
    it('shuts down with the listener it is given', async () => {
        const server = asStub<Server>({});
        const stop = createStop(
            () => server,
            [],
            () => undefined
        );

        await stop();

        expect(shutdownInfra.mock.calls[0]?.[0]).toBe(server);
    });

    it('forgets the listener once the teardown settles', async () => {
        const forget = jest.fn();

        await createStop(() => undefined, [], forget)();

        expect(forget).toHaveBeenCalledTimes(1);
    });

    it('joins a shutdown already running instead of starting a second', async () => {
        const stop = createStop(
            () => undefined,
            [],
            () => undefined
        );

        await Promise.all([stop(), stop()]);

        expect(shutdownInfra).toHaveBeenCalledTimes(1);
    });

    it('can stop again after a teardown has settled', async () => {
        const stop = createStop(
            () => undefined,
            [],
            () => undefined
        );

        await stop();
        await stop();

        expect(shutdownInfra).toHaveBeenCalledTimes(2);
    });

    it("hands the modules' settle hooks to the teardown, each the same budget, and skips a module with none", async () => {
        const settle = jest.fn((_timeoutMs: number) => Promise.resolve());
        const other = jest.fn((_timeoutMs: number) => Promise.resolve());
        const modules = [
            asStub<AppModule>({ name: 'a', settle }),
            asStub<AppModule>({ name: 'b' }),
            asStub<AppModule>({ name: 'c', settle: other })
        ];

        await createStop(
            () => undefined,
            modules,
            () => undefined
        )();
        await shutdownInfra.mock.calls[0]?.[2]?.(1234);

        expect(settle).toHaveBeenCalledWith(1234);
        expect(other).toHaveBeenCalledWith(1234);
    });
});
