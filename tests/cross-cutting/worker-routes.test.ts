/**
 * What the worker process serves over HTTP, module by module. Its own `GET /livez` (`src/app/worker-process.ts`) is not
 * here: it answers a fixed `ok` and touches nothing.
 *
 * The worker has no rate limiter on purpose: it is not the API, and only our own scraper calls it. So a new route
 * there is a decision, and this list is where it is written down. CodeQL's rule for a missing limiter is switched
 * off (`.github/codeql/codeql-config.yml`) and would not say a word.
 *
 * @see docs/build/codeql.md#what-we-switch-off
 */
import { enabledModules } from '../../src/modules';
import { routeTable } from '@tests/routes';

/** The approved worker routes: module name → `METHOD /path`. A tier without the module just has no use for its line. */
const APPROVED: Partial<Record<string, string[]>> = {
    // Behind the scraper's own credential (`isMetricsScraper`).
    observability: ['GET /observability/metrics']
};

/** Each enabled module with the routes it mounts on the worker, `basePath` in front. */
const mounted = enabledModules.map(({ name, workerMounts = [] }) => ({
    name,
    routes: workerMounts.flatMap(({ basePath, routes }) =>
        routeTable(routes).map(({ method, path }) => `${method} ${basePath}${path}`)
    )
}));

describe('the routes a module mounts on the worker', () => {
    // A failure here: decide what protects the new route (nothing limits calls there), then add it to `APPROVED`.
    it.each(mounted)('$name: only the approved ones', ({ name, routes }) => {
        expect(routes).toEqual(APPROVED[name] ?? []);
    });
});
