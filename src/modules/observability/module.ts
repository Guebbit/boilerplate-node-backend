/**
 * @module
 * The operator-facing view of the running service: health, a metrics overview, the live SSE
 * stream, the Prometheus scrape endpoint, and the audit trail. Depends on `audit-logs` for
 * `GET /observability/audit`; the Prometheus registry and the HTTP counters it reads stay in
 * `infrastructure/observability`, since every module registers onto that same registry. Every
 * route is authenticated, but not with the same style — see `routes.ts`.
 *
 * Reaches far: every domain's counters, BY STRING off the shared registry
 *   (`metricsRegistry.getSingleMetric('auth_login_total')`), never by import — so it can report on
 *   domains it may not name. Renaming a counter compiles fine and breaks this silently, which is
 *   why `metric-names.test.ts` exists. The totals other modules add (`AppModule.figures`) reach it
 *   the other way round: each module declares its own, and only whole-number totals belong here,
 *   never one that could single out a person.
 */

import path from 'node:path';
import { resolveFigures, type AppModule } from '@kernel/registry';
import { router } from './routes';
import { workerRouter } from './worker-routes';
import { observabilityConfig } from './config';
import { setFigures } from './services/figures';
// Registers the `dependency_up` gauge with the metrics registry at module load.
import './metrics';

/**
 * Once every enabled module is known, collect the totals they add to the overview — it cannot
 * import the modules that own them.
 *
 * @param modules - every enabled module, in registration order
 */
const onRegistered = (modules: readonly AppModule[]): void => {
    setFigures(resolveFigures(modules));
};

/** This module's manifest entry: routes and locales — no event subscriptions, no seeds. */
export default {
    name: 'observability',
    mounts: [{ basePath: '/observability', routes: router }],
    /** The scrape again, on the worker's port: the worker moves counters the API never does. */
    workerMounts: [{ basePath: '/observability', routes: workerRouter }],
    /** The scrape token's placeholder gate and the telemetry sinks: see `./config`. */
    config: [observabilityConfig.slice],
    onRegistered,
    locales: path.join(__dirname, 'locales'),
    /**
     * Infrastructure — health, metrics, the audit read endpoint, the SSE stream. Owns no
     * collection of its own; the audit rows it writes belong to `audit-logs`.
     */
    personalData: 'none'
} satisfies AppModule;
