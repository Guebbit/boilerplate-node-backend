/**
 * The application with an EMPTY module registry: the kernel, the infrastructure and the app tier
 * alone. The property under test is that the app boots and answers on its own — the probes, the
 * `GET /config` the kernel composes, a guest — and that every path a module would have served is a
 * plain 404, not a crash or a 405.
 *
 * Driven by mocking the registry (`src/modules.ts`) rather than deleting modules, so it holds in
 * every build: the full one proves the kernel does not lean on a module, and a build stripped of
 * every module (`npm run demo:remove -- --modules <all>`) runs the same file unchanged.
 *
 * @see docs/understand/modules.md#adding-and-removing-a-domain
 */
import type { Response } from 'express';
import request from 'supertest';
import { asStub } from '@tests/stub';
import { createApp } from '../../src/app';
import { OPERATION_ROUTES } from '@api/operation-routes';
import { markServerListening } from '@infrastructure/runtime/readiness';
import { setupTestDb } from '@tests/setup-test-db';
import {
    clearDeadSessionCookie,
    cookieAuthenticatesRequests,
    resolveBearer,
    resolveCookie,
    watchCookie
} from '@kernel/authentication';

/** Replaces the registry the app tier reads: no module, so nothing mounts and nothing contributes. */
jest.mock('../../src/modules', () => ({
    enabledModules: [],
    servedModuleNames: new Set<string>(),
    enabledModuleDirectories: () => []
}));

// `/readyz` also asks for a live database connection, which the in-memory one provides.
setupTestDb();

/** The app, built once with the empty registry. */
const { app } = createApp();

/**
 * The verbs a contract route declares, upper-case, as supertest names them in lower case. Local, not
 * `tests/support/ownership-sweep.ts`'s `Verb`: that file reaches modules, and this test must stay
 * in a build with none.
 */
type Verb = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

/**
 * A request path that matches a contract route's pattern: each `{param}` segment becomes `x`.
 * @param pattern - the route's generated matcher, e.g. `/^\/products\/([^/]+)$/i`
 */
const pathOf = (pattern: RegExp): string =>
    pattern.source
        .replaceAll('([^/]+)', 'x')
        .replaceAll(String.raw`\/`, '/')
        .slice(1, -1);

describe('an app with no module', () => {
    beforeAll(() => {
        markServerListening();
    });

    it('answers the liveness and readiness probes', async () => {
        const live = await request(app).get('/livez');
        const ready = await request(app).get('/readyz');

        expect(live.status).toBe(200);
        expect(ready.status).toBe(200);
    });

    it('answers the public ping with a request id', async () => {
        const response = await request(app).get('/');

        expect(response.status).toBe(200);
        expect(response.body).toEqual({ status: 'ok' });
        expect(response.headers['x-request-id']).toBeTruthy();
    });

    it('answers GET /config with the kernel’s own part alone, and lets it be cached', async () => {
        const response = await request(app).get('/config');

        expect(response.status).toBe(200);
        expect(Object.keys(response.body as object)).toEqual(['supportEmail']);
        expect(response.headers['cache-control']).toBe('public, max-age=60');
    });

    it('still answers the public config to a request carrying a bearer and a cookie (no session machinery to refuse it)', async () => {
        const response = await request(app)
            .get('/config')
            .set('Authorization', 'Bearer not-a-token')
            .set('Cookie', '__Host-session=ses_nothing');

        expect(response.status).toBe(200);
    });

    it('refuses every path a module would have served with a plain 404', async () => {
        const modulePaths = OPERATION_ROUTES.filter(({ module }) => module !== null);

        const statuses = await Promise.all(
            modulePaths.map(({ pattern, methods }) => {
                const [method = 'GET'] = methods;
                // Narrows to supertest's method names: the contract declares only these verbs.
                const verb = method.toLowerCase() as Lowercase<Verb>;
                return request(app)
                    [verb](pathOf(pattern))
                    .then((response) => ({ path: pathOf(pattern), status: response.status }));
            })
        );

        expect(statuses.filter(({ status }) => status !== 404)).toEqual([]);
    });

    it('answers an unknown path with the problem+json 404', async () => {
        const response = await request(app).get('/nothing-here');

        expect(response.status).toBe(404);
        expect(response.headers['content-type']).toMatch(/application\/problem\+json/);
    });
});

describe('the kernel’s session port with no resolver installed', () => {
    it('resolves a bearer and a cookie to a miss, never an error', async () => {
        await expect(resolveBearer('anything')).resolves.toEqual({ miss: 'malformed' });
        await expect(resolveCookie('anything')).resolves.toEqual({ miss: 'malformed' });
        await expect(watchCookie('anything')).resolves.toEqual({ miss: 'malformed' });
    });

    it('lets no cookie authenticate a request, and has no dead cookie to clear', () => {
        const clear = jest.fn();

        clearDeadSessionCookie(asStub<Response>({ clearCookie: clear }));

        expect(cookieAuthenticatesRequests()).toBe(false);
        expect(clear).not.toHaveBeenCalled();
    });
});
