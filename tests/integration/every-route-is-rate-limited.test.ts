/**
 * Every route the app mounts sits behind the app-wide rate limiter, bar the two health probes.
 *
 * CodeQL's rule for this (`js/missing-rate-limiting`) is switched off, because it cannot see our limiter
 * (`.github/codeql/codeql-config.yml`): this test watches instead. One request spends a budget of one, then each
 * route must answer 429, whoever calls it: the limiter runs before the session, the parsers and the database.
 *
 * @see docs/build/codeql.md#what-we-switch-off
 */
import supertest from 'supertest';
import type { Express } from 'express';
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

describe('a caller over the app-wide budget', () => {
    let app: Express;

    beforeAll(async () => {
        app = await withReloadedRateLimits(
            () => import('../../src/app'),
            { NODE_RATE_LIMIT_MAX: '1' },
            ({ createApp }) => createApp().app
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
});
