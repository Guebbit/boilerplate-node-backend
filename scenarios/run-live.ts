#!/usr/bin/env tsx
/**
 * The live e2e entry: the real application on real Mongo, Redis and RabbitMQ, plus the demo's
 * reset — `npm run e2e:live`.
 *
 * Boots like `src/main.ts` (tracing first, then the development doubles, then the app and the
 * signal handlers) and hands `createApp` the same extension `run-server.ts` does: it builds the
 * default scenario (`shop`, else `furnished`, else `blank`) before listening, and mounts
 * `POST /__test/restore` and the rest of the control surface. A reset is then one request that
 * replays rows from memory, instead of a process that boots the app and drives the whole shop
 * history again.
 *
 * Differs from `run-server.ts` on purpose:
 *   - no in-memory Mongo, and no forced absence of Redis or the broker: it uses what the
 *     environment names, so it needs a worker beside it (`npm run e2e:worker`);
 *   - no forced outbox mail transport: a live run sends through SMTP to Mailpit;
 *   - the rate limits are raised only for the budgets no live spec reads (`LIVE_SPEC_BUDGETS`).
 *
 * Refuses a deployment, a run without `NODE_E2E_RUN`, and any host but loopback: its routes have
 * no login. See `./support/live-guards`.
 *
 * @see docs/build/demo-profile.md#the-live-entry
 */
// First: loads `.env` into the environment, as `src/main.ts` does.
import '@infrastructure/config/dotenv';
// Before any model loads: Mongoose defaults are read at schema build.
import '@infrastructure/runtime/mongoose-boot';
// OTel starts before the app (express, http, the models) loads: it patches them as required.
import { startTracing } from '@infrastructure/runtime/otel-sdk';
import { logger } from '@infrastructure/adapters/logger';
import { currentEnvironment, installEnvironment } from '@infrastructure/config/store';
import { loadDevelopmentDoubles } from '@app/development-doubles';
import { DEMO_BANK_TRANSFER, LIVE_RATE_LIMITS } from './rate-limits';
import { assertLiveEntryAllowed } from './support/live-guards';

/** Start the OpenTelemetry SDK before the app loads (it patches express, http and the models). */
startTracing();

Promise.resolve()
    .then(() => {
        assertLiveEntryAllowed();

        /**
         * Before the app is imported: a limiter reads its budget once, at import. The bank-transfer
         * beneficiary is applied only where nothing is set, so a `.env` naming its own keeps it and
         * the `shop` scenario's `order.awaitingTransfer` guarantee can hold either way.
         */
        installEnvironment({
            ...Object.fromEntries(
                Object.entries(DEMO_BANK_TRANSFER).filter(
                    ([key]) => currentEnvironment()[key] === undefined
                )
            ),
            ...LIVE_RATE_LIMITS
        });
    })
    .then(() => loadDevelopmentDoubles())
    .then(() =>
        Promise.all([
            import('../src/app'),
            import('../src/modules'),
            import('@kernel/registry'),
            import('@infrastructure/runtime/server-lifecycle'),
            import('./support/demo'),
            import('./support/live-broker')
        ])
    )
    .then(([{ createApp }, { enabledModules }, { resolveJobs }, lifecycle, demo, broker]) => {
        const { start, stop } = createApp({
            extension: {
                install: (app) => {
                    demo.installDemo(app, resolveJobs(enabledModules), broker.createBrokerGate());
                },
                afterBoot: () => demo.restoreScenario()
            }
        });

        // SIGTERM and SIGINT run the app's graceful `stop`.
        lifecycle.registerSignalHandlers(stop);

        // A boot failure tears down what already came up, then exits non-zero.
        return start().catch((error: unknown) => lifecycle.failBoot(error, stop));
    })
    .catch((error: unknown) => {
        logger.error({ message: 'live entry failed to boot', error });
        process.exit(1);
    });
