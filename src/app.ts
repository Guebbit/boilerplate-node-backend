/**
 * @module
 * `createApp()`: builds one Express application — infrastructure (OTel, cache, queue, i18n),
 * every enabled module mounted — and hands back its start/stop lifecycle. OTel
 * initializes before anything it instruments is imported — the only ordering constraint the
 * rest of the file exists to preserve.
 *
 * Calling it is the side effect (registering modules, mounting middleware), not IMPORTING it —
 * `tests/support/http.ts` calls it once for the `app` object alone, `scenarios/apply.ts` calls
 * `boot()` but never `start()`. Nothing here decides to serve traffic: `src/serve.ts` is the one
 * place that calls `start()` and wires it to the process signals, for whichever entry point
 * (`main.ts`) actually wants a listening server.
 */

/**
 * First: the tracing setup below already reads config, and the config store reads the environment
 * once — `.env` has to be loaded before that read.
 */
import './infrastructure/config/dotenv';

/**
 * OTel must initialize before express, http and the models are imported. `main.ts` starts it
 * itself and imports this file dynamically. Imported statically (a test, a script), the imports
 * below are hoisted above this call, so there it is a safety net, not the ordering guarantee.
 */
import { startTracing } from '@infrastructure/runtime/otel-sdk';

/** Start the OpenTelemetry SDK; see the note above for when this call is early enough. */
startTracing();

import express from 'express';
import type { Express } from 'express';
import type { Server } from 'node:http';
import { installEnvironment, type EnvironmentOverrides } from '@infrastructure/config/store';
import { logger } from '@infrastructure/adapters/logger';
import { serverConfig } from '@infrastructure/runtime/config';
import { listenOn } from '@infrastructure/runtime/server-lifecycle';
import { WEB_SERVER_SELECTION_TIMEOUT_MS } from '@infrastructure/runtime/database';
import { markServerListening } from '@infrastructure/runtime/readiness';
import { isTranslationAvailable } from '@kernel/translation';

import { registerModules } from '@kernel/registry';
import { enabledModules } from './modules';
import { APP_CONFIG_SLICES } from '@app/config';
import { bootProcess, createStop } from '@app/process-boot';

import { applyServerTimeouts, installRequestParsing, installSecurity } from '@app/security';
import { installRequestContext, requestIdMiddleware } from '@app/request-context';
import { installTelemetry } from '@app/telemetry';
import { installStatic } from '@app/static-assets';
import { attachLocale } from '@infrastructure/http/middlewares/locale';
import { rateLimiter } from '@infrastructure/http/middlewares/rate-limit';
import { closeWhileDraining } from '@infrastructure/http/middlewares/connection-close';
import { installRoutes } from '@app/routes';
import { installErrorHandling } from '@app/error-handling';

/** One built application's lifecycle — what {@link createApp} hands back. */
export interface AppInstance {
    /** The mounted Express application — a supertest agent's whole surface, no boot needed. */
    app: Express;
    /**
     * The database, the cache, the queue and its workers, then i18n and the validation messages
     * that read through it — everything a request needs answering except a socket to arrive on.
     * Separate from {@link AppInstance.start} for one caller — `scenarios/apply.ts`, which must not
     * bind `NODE_PORT`.
     */
    boot: () => Promise<void>;
    /**
     * {@link AppInstance.boot}, the extension's `afterBoot` step if it has one, then listen.
     * Idempotent — a second call while the server is already listening resolves with the running
     * instance rather than binding twice.
     */
    start: () => Promise<Server>;
    /**
     * Graceful shutdown. The in-flight promise is memoised, so concurrent callers (a signal
     * handler and a test's `afterAll`) share one shutdown rather than racing two.
     */
    stop: () => Promise<void>;
}

/**
 * What a process may bolt on without the application knowing why: extra routes, and a step between
 * boot and listening. The demo profile's control surface is the only user (`scenarios/run-server.ts`
 * passes it); production passes none, so nothing here is reachable in a deployment.
 */
export interface AppExtension {
    /**
     * Mount extra routes. Called before the routes' own 404 catch-all, which would swallow
     * anything mounted after it.
     *
     * @param app - the application being built
     */
    install?: (app: Express) => void;
    /**
     * A step that runs after {@link AppInstance.boot} and before the socket opens — the demo's
     * first scenario build, so a readiness probe never sees an unfurnished app.
     */
    afterBoot?: () => Promise<void>;
}

/** What {@link createApp} takes. */
export interface AppOptions {
    /**
     * Environment variables to run this app with, laid over the process environment (`undefined`
     * unsets one). They pass through the same parser and boot gate as the real ones.
     *
     * Process-wide, because the config slices are: the last app built wins. Read-at-import
     * settings (a limiter's budget) only see it if it was installed before the first import of
     * this file — `scenarios/apply.ts` does that with `installEnvironment` itself.
     */
    env?: EnvironmentOverrides;
    /** Extra routes and a post-boot step. Absent for every profile but the demo one. */
    extension?: AppExtension;
}

/** The shared boot, with the web process's short wait for a reachable Mongo server. */
const boot = (): Promise<void> => bootProcess(WEB_SERVER_SELECTION_TIMEOUT_MS);

/**
 * Builds one Express application, synchronously: validates every module's required config,
 * attaches its domain-event handlers, lets each pull whatever cross-module lookup it needs
 * (`locales`' `translatables`, `account`'s `personalData` sections) through its own
 * `onRegistered` hook, then mounts the middleware stack and every route — all before the first
 * request can arrive, and all before `boot()` or `start()` are ever called, so a caller that
 * only wants `.app` (a supertest agent) needs neither.
 *
 * Callable more than once — each call is an independent instance with its own `activeServer`
 * closure, so `boot`/`start`/`stop` take no config of their own: the one
 * parameter is {@link AppOptions}, applied before anything below reads a setting.
 *
 * @param options - the environment to build with, if not the process's own
 */
export const createApp = (options: AppOptions = {}): AppInstance => {
    if (options.env) installEnvironment(options.env);

    const app = express();

    /** The server this instance is currently listening on, if any. */
    let activeServer: Server | undefined;

    const start = (): Promise<Server> => {
        if (activeServer?.listening) return Promise.resolve(activeServer);

        return (
            boot()
                /**
                 * The extension's own step — for the demo, only ever the initial build:
                 * `POST /__test/restore` replays it from memory afterwards. Before `listen`, so the
                 * paired frontend's readiness probe (`GET /`, which only resolves once listening)
                 * never observes an app that is connected but has not seeded its scenario yet.
                 */
                .then(() => options.extension?.afterBoot?.())
                .then(() => {
                    const { NODE_PORT: port, NODE_HOST: host } = serverConfig();
                    /**
                     * Unset by default, which binds every interface — the shape every profile but
                     * the demo one wants. `run-server.ts` sets it to loopback: its control surface
                     * has no login and publishes the sign-in, so binding every interface would hand
                     * both to anyone on the LAN.
                     */
                    // Stryker disable next-line all
                    logger.info('------------- SERVER START -------------');
                    return listenOn(app, port, host).then((server) => {
                        /**
                         * Before the first request can arrive, because they bound how long one may
                         * take to send. See `app/security.ts`.
                         */
                        applyServerTimeouts(server);
                        // Stryker disable next-line all
                        logger.info(`Server listening on port ${String(port)}`);
                        activeServer = server;
                        // `GET /readyz` starts answering 200 only from here — see `readiness.ts`.
                        markServerListening();
                        return server;
                    });
                })
        );
    };

    const stop = createStop(
        () => activeServer,
        enabledModules,
        () => {
            activeServer = undefined;
        }
    );

    registerModules(enabledModules, APP_CONFIG_SLICES);

    /**
     * `locales` being absent is a supported deployment shape, not a
     * misconfiguration — this is the one line that says so, once, rather than a reader inferring it
     * from an admin screen that quietly has nothing to show.
     */
    if (!isTranslationAvailable())
        logger.info('translation provider: none — content is monolingual');

    /**
     * The middleware stack, in the order a request travels it.
     *
     * Express applies middleware in registration order, so this sequence IS the behaviour, not a
     * summary of it. Eight dependencies are load-bearing and none of them is visible from a call site:
     *
     * - the draining mark is first, so even a refusal from the layers below tells a client to reconnect;
     * - the request id precedes even security, so a refused request is still correlatable;
     * - security follows, because `trust proxy` decides what `request.ip` means and the
     *   rate limiter keys its buckets on it;
     * - static files come before the rate limiter, so the images a page loads do not spend the
     *   caller's request budget — and before request context and telemetry, which they do not need;
     * - the locale precedes the rate limiter and request parsing, because the limiter's 429 and a
     *   parser's refusal are answered by the middleware that runs before any route and must already
     *   speak the caller's language;
     * - request context precedes request parsing and the routes: a refused body leaves its access
     *   line, and every controller reads the request id and the observability handle it attaches.
     *   It follows the rate limiter, whose 429 logs itself;
     * - telemetry precedes request parsing and the routes, so its timer wraps both rather than
     *   following them;
     * - error handling comes last, because an express error handler only catches what was mounted
     *   before it.
     *
     * Each install owns the ordering *within* its own group and documents it there.
     */
    // First: every later refusal, the limiter's included, must tell a draining client to reconnect.
    app.use(closeWhileDraining);
    // Before security: the global limiter's 429 must already carry the request id.
    app.use(requestIdMiddleware);
    installSecurity(app);
    installStatic(app);
    /**
     * Before the limiter and parsing: the global limiter's 429 and a parser's 400 / 413 / 415 answer
     * in the caller's language, with `Content-Language`.
     */
    app.use(attachLocale);
    // Before the access log: a refused request already writes its own warn line, so a flood costs one line each, not two.
    app.use(rateLimiter);
    installRequestContext(app);
    installTelemetry(app);
    // After both: a body a guard or the parser refuses still leaves its access line and its metric sample.
    installRequestParsing(app);
    /**
     * The extension's routes (the demo's /__test/*), when a process passed one. Before
     * installRoutes, whose 404 catch-all would swallow anything mounted after it.
     */
    options.extension?.install?.(app);
    installRoutes(app);
    installErrorHandling(app);

    return { app, boot, start, stop };
};
