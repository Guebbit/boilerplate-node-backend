/**
 * `createWorker`: what the worker process boots, how it answers on its own port, and how it stops.
 *
 * The order is the behaviour: consumers bind LAST, after the shared boot (stores, translations,
 * mail templates), or a job taken in the first second would send a key instead of a sentence.
 */
import { createServer, type AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { setEnvironment } from '@tests/environment';

/** The steps the worker ran, in order. */
const calls: string[] = [];

/** The shared teardown, recorded rather than run. */
const stopProcess = jest.fn(() => Promise.resolve());

/** The shared teardown's factory: the cases read what the worker handed it. */
const createStop = jest.fn((..._arguments: unknown[]) => stopProcess);

/** The module registry's registration, recorded rather than run. */
const registerModules = jest.fn();

jest.mock('../../../src/app/process-boot', () => ({
    bootProcess: () => {
        calls.push('boot-process');
        return Promise.resolve();
    },
    createStop: (...arguments_: unknown[]) => createStop(...arguments_)
}));
jest.mock('../../../src/app/workers', () => ({
    registerWorkers: () => {
        calls.push('consumers');
        return Promise.resolve();
    }
}));
jest.mock('@kernel/registry', () => ({ registerModules }));
// Real but for the slice list: the listener's timeouts are read from `appConfig`.
jest.mock('../../../src/app/config', () => ({
    ...jest.requireActual<typeof import('../../../src/app/config')>('../../../src/app/config'),
    APP_CONFIG_SLICES: ['stub-slice']
}));
// What a worker mounts is what the modules declare: one module with a worker route, one without.
jest.mock('../../../src/modules', () => {
    const { Router: createRouter } = jest.requireActual<typeof import('express')>('express');
    const workerRouter = createRouter();
    workerRouter.get('/ping', (_request, response) => {
        response.status(200).json({ pong: true });
    });
    return {
        enabledModules: [
            {
                name: 'with-worker-routes',
                workerMounts: [{ basePath: '/side', routes: workerRouter }]
            },
            { name: 'no-worker-routes' }
        ]
    };
});

import { createWorker } from '@app/worker-process';
import { enabledModules } from '../../../src/modules';

/** Where the listener a started worker opened can be reached. */
const urlOf = (server: Server, path: string) =>
    `http://127.0.0.1:${String((server.address() as AddressInfo).port)}${path}`; // listening on a TCP port: address() is an AddressInfo, not a pipe name

/** A port nothing listens on right now: the operating system picks one (0), and it is released. */
const freePort = (): Promise<number> =>
    new Promise((resolve, reject) => {
        const probe = createServer();
        probe.once('error', reject);
        probe.listen(0, () => {
            const { port } = probe.address() as AddressInfo; // listening on a TCP port: address() is an AddressInfo
            probe.close(() => resolve(port));
        });
    });

/**
 * Starts a worker on a free port and runs `body` against it.
 *
 * @param body - the check; the listener is closed when it settles
 */
const withStartedWorker = (body: (server: Server) => Promise<void>) =>
    freePort().then((port) => {
        setEnvironment({ NODE_WORKER_PORT: String(port) });
        return createWorker()
            .start()
            .then((server) =>
                body(server).finally(() => new Promise((resolve) => server.close(resolve)))
            );
    });

beforeEach(() => {
    calls.length = 0;
    jest.clearAllMocks();
});

describe('createWorker', () => {
    it('registers the modules once, at creation, with the app config slices', () => {
        createWorker();

        expect(registerModules).toHaveBeenCalledTimes(1);
        expect(registerModules.mock.calls[0]?.[1]).toEqual(['stub-slice']);
    });

    it('hands the enabled modules to the stop, so their `settle` hooks run at shutdown', () => {
        createWorker();

        expect(createStop.mock.calls[0]?.[1]).toBe(enabledModules);
    });

    it('binds the consumers only after the shared boot', async () => {
        await createWorker().boot();

        expect(calls).toEqual(['boot-process', 'consumers']);
    });

    it('handles a lost promise and an uncaught throw itself, as the web process does', () => {
        const events = ['uncaughtException', 'unhandledRejection'] as const;
        const before = events.map((event) => process.listeners(event));
        setEnvironment({ NODE_ENV: 'production' });

        createWorker();

        // Process-global, and Jest must keep reporting its own: remove both before asserting.
        const added = events.map((event, index) =>
            process.listeners(event).filter((listener) => !before[index]?.includes(listener))
        );
        for (const [index, event] of events.entries())
            for (const listener of added[index] ?? []) process.off(event, listener);
        expect(added.map((listeners) => listeners.length)).toEqual([1, 1]);
    });

    describe('its listener', () => {
        it('bounds how long a client may take to send, with the web process’s settings', () => {
            setEnvironment({
                NODE_HTTP_HEADERS_TIMEOUT_MS: '3000',
                NODE_HTTP_REQUEST_TIMEOUT_MS: '9000',
                NODE_HTTP_KEEP_ALIVE_TIMEOUT_MS: '7000'
            });
            return withStartedWorker((server) => {
                expect([
                    server.headersTimeout,
                    server.requestTimeout,
                    server.keepAliveTimeout
                ]).toEqual([3000, 9000, 7000]);
                return Promise.resolve();
            });
        });

        it('opens only after the consumers are bound', () =>
            withStartedWorker((server) => {
                expect(calls.at(-1)).toBe('consumers');
                expect(server.listening).toBe(true);
                return Promise.resolve();
            }));

        it('answers GET /livez, and nothing the API serves', () =>
            withStartedWorker(async (server) => {
                const livez = await fetch(urlOf(server, '/livez'));
                const notes = await fetch(urlOf(server, '/notes'));

                expect([livez.status, notes.status]).toEqual([200, 404]);
            }));

        it('sends the API secure headers and answers an unknown path with its problem-details 404', () =>
            withStartedWorker(async (server) => {
                const response = await fetch(urlOf(server, '/nothing-here'));

                expect(response.headers.get('x-powered-by')).toBeNull();
                expect(response.headers.get('x-content-type-options')).toBe('nosniff');
                expect(response.headers.get('x-frame-options')).toBe('DENY');
                expect(response.headers.get('content-security-policy')).toContain(
                    "frame-ancestors 'none'"
                );
                expect(response.status).toBe(404);
                expect(response.headers.get('content-type')).toContain('application/problem+json');
            }));

        it('serves what a module mounts on the worker, under its own base path', () =>
            withStartedWorker(async (server) => {
                const mounted = await fetch(urlOf(server, '/side/ping'));
                const elsewhere = await fetch(urlOf(server, '/ping'));

                expect([mounted.status, elsewhere.status]).toEqual([200, 404]);
                expect(await mounted.json()).toEqual({ pong: true });
            }));
    });
});
