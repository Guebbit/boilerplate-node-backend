/**
 * Every route the app mounts sits behind the app-wide rate limiter, bar the two health probes.
 *
 * CodeQL's rule for this (`js/missing-rate-limiting`) is switched off, because it cannot see our limiter
 * (`.github/codeql/codeql-config.yml`): this test watches instead. One request spends a budget of one, then each
 * route must answer 429, whoever calls it: the limiter runs before the session, the parsers and the database.
 *
 * Those lists miss an address written straight into `src/app.ts`, so the last case reads the finished app too.
 *
 * @see docs/build/codeql.md#what-we-switch-off
 */
import express from 'express';
import supertest from 'supertest';
import type { Express, RequestHandler } from 'express';
import { withReloadedRateLimits } from '@tests/rate-limit-harness';
import { everyMountedRoute } from '@tests/contract-routes';
import { routeTable } from '@tests/routes';
import { router as systemRoutes } from '@app/system-routes';
import { router as configRoutes } from '@app/config-routes';

/** The only routes the limiter lets through: an orchestrator asks them on a fixed interval (`rate-limit.ts`, `skip`). */
const UNLIMITED = new Set(['/livez', '/readyz']);

/** Each mounted endpoint, the modules' and the app's own, every `:param` filled with a well-formed id. */
const routes = [
    ...everyMountedRoute(),
    ...routeTable(systemRoutes),
    ...routeTable(configRoutes)
].map(({ method, path }) => ({
    method,
    path: path.replaceAll(/:\w+/g, '0'.repeat(24))
}));

/** The part of one mounted Express layer the last case reads (`router/lib/layer.js`). */
type MountedLayer = Express['router']['stack'][number] & {
    /** The mounted function; a router carries its own `stack`. */
    handle: { stack?: unknown[] };
    /** Whether it is mounted on `/`, so on every address. */
    slash: boolean;
};

/**
 * The names of what `app` mounts before `limiter` and answers an address. Express keeps every mounted layer, in
 * order, in `app.router.stack`; before the limiter only middleware on `/` may stand. Refused:
 * - a route: the layer has `route`;
 * - a router: the mounted function has its own `stack`;
 * - another app: Express wraps it in a function named `mounted_app`;
 * - anything mounted on a path: `slash` is true only for `/`.
 *
 * @param app - the app to read
 * @param limiter - the layer everything with an address must follow
 * @throws {Error} when the app does not mount the limiter
 */
const mountedBefore = (app: Express, limiter: RequestHandler): string[] => {
    // `slash` is on every layer Express makes; its types leave it out.
    const layers = app.router.stack as MountedLayer[];
    const limiterAt = layers.findIndex(({ handle }) => handle === limiter);
    if (limiterAt === -1) throw new Error('the limiter is not mounted');

    return layers
        .slice(0, limiterAt)
        .filter(
            ({ route, handle, slash, name }) =>
                route !== undefined ||
                handle.stack !== undefined ||
                name === 'mounted_app' ||
                !slash
        )
        .map(({ name }) => name);
};

describe('a caller over the app-wide budget', () => {
    let app: Express;
    let limiter: RequestHandler;

    beforeAll(async () => {
        [app, limiter] = await withReloadedRateLimits(
            () =>
                Promise.all([
                    import('../../src/app'),
                    import('@infrastructure/http/middlewares/rate-limit')
                ]),
            { NODE_RATE_LIMIT_MAX: '1' },
            ([{ createApp }, { rateLimiter }]) => [createApp().app, rateLimiter] as const
        );
        await supertest(app).get('/').expect(200);
    });

    it('has routes to check', () => {
        expect(routes).not.toHaveLength(0);
    });

    it.each(routes)(
        'is refused on $method $path, unless it is a probe',
        async ({ method, path }) => {
            // Narrows to supertest's method names: the routers declare only these verbs.
            const verb = method.toLowerCase() as Lowercase<
                'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
            >;
            const answer = await supertest(app)[verb](path);

            expect(answer.status === 429).toBe(!UNLIMITED.has(path));
        }
    );

    it('has no address of its own mounted before the limiter', () => {
        expect(mountedBefore(app, limiter)).toEqual([]);
    });
});

/** A middleware that lets everything through. */
const pass: RequestHandler = (_request, _response, next) => {
    next();
};

describe('what counts as an address before the limiter', () => {
    it.each<[string, (app: Express) => void]>([
        ['a route', (app) => app.get('/a', pass)],
        ['a middleware on a path', (app) => app.use('/a', pass)],
        ['a router', (app) => app.use(express.Router())],
        ['another app', (app) => app.use(express())],
        ['another app on a path', (app) => app.use('/a', express())]
    ])('finds %s, and not the same one after it', (_label, mount) => {
        const limiter: RequestHandler = pass.bind(undefined);
        const before = express().use(pass);
        mount(before);
        before.use(limiter);
        const after = express().use(pass).use(limiter);
        mount(after);

        expect(mountedBefore(before, limiter)).toHaveLength(1);
        expect(mountedBefore(after, limiter)).toEqual([]);
    });
});
