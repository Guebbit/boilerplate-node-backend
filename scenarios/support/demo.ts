/**
 * @module
 * The control surface of the two `scenarios/` entries that serve the paired frontend's e2e suite:
 * `run-server.ts` (`npm run demo`, in-memory) and `run-live.ts` (`npm run e2e:live`, real Mongo,
 * Redis and RabbitMQ). Each hands {@link installDemo} and {@link restoreScenario} to `createApp`.
 * Nothing under `src/` knows it exists: a deployed backend has no such routes.
 *
 * Seven routes for the paired frontend's e2e suite, all under `/__test/*`:
 *   `POST /__test/restore`    empty the database, put a named scenario back, clear the outbox and
 *                             return the clock to real time
 *   `GET /__test/scenario`    what is restored: the logins, and a row id per guarantee name
 *   `GET /__test/emails`      what the app "sent" since the last restore; not mounted unless the
 *                             mail transport is the in-memory outbox (a live run reads Mailpit)
 *   `GET /__test/clock`       the demo clock: what `Date.now()` answers, and its lead on real time
 *   `POST /__test/clock`      move it FORWARD by `advanceMs`, never back; then trigger a job that
 *                             should react through its own door (e.g. the reservation sweep)
 *   `POST /__test/jobs/:name` run one declared job now; the colon becomes a dash (`reap-orders`)
 *   `GET /__test/jobs`        the lever names of every declared job
 * Plus each shop module's own levers (`./doubles/<module>/levers.ts`), e.g. `POST
 * /__test/payments/refund-failure` and `POST /__test/payments/dispute`.
 *
 * Built:  a scenario is BUILT once per process and REPLAYED after that ({@link buildOnce}).
 * Auth:   none, since both entries bind loopback only and refuse a deployment.
 */

import type { Express, Request, Response } from 'express';
import { clearCache } from '@infrastructure/adapters/cache';
import { mailConfig } from '@infrastructure/adapters/config';
import { limitsRedisUrl } from '@infrastructure/adapters/limits-redis';
import { logger } from '@infrastructure/adapters/logger';
import {
    clearRateLimitCounters,
    resetMemoryRateLimitCounters
} from '@infrastructure/http/middlewares/rate-limit-store';
import { rejectResponse } from '@infrastructure/http/response';
import { refreshLocaleOverrides } from '@infrastructure/i18n';
import type { JobDeclaration } from '@kernel/registry';
import { seedCredentials } from '@scenarios/accounts';
import { DEFAULT_SCENARIO, buildScenario, isScenarioName } from '@scenarios/index';
import {
    captureDatabase,
    emptyDatabase,
    restoreDatabaseCopy,
    type DatabaseCopy
} from './database-snapshot';
import { getDemoClock, type DemoClock } from './demo-clock';
import { clearDemoOutbox, readDemoOutbox } from './doubles/mail-outbox';
import { z } from 'zod';
import { installModuleLevers } from './doubles/levers.generated';

/**
 * Thrown for anything `scenarios/index.ts`'s `SCENARIOS` registry does not carry — by
 * {@link restoreScenario} for an unknown name, and by {@link installDemo} for a `scenario` field
 * that is not even a string. Takes `unknown` so both share one message format.
 */
export class UnknownScenarioError extends Error {
    /** @param name - whatever the caller sent as the scenario name, rendered with `JSON.stringify`. */
    constructor(name: unknown) {
        super(`unknown scenario: ${JSON.stringify(name)}`);
    }
}

/** One scenario as this process built it: every row, and what each guarantee name points at. */
interface ScenarioCopy {
    /** The resolved name — `DEFAULT_SCENARIO` when the caller named none. */
    name: string;
    /** Every row of the scenario, by collection. */
    database: DatabaseCopy;
    /** What each guarantee name points at, by name to id. */
    subjects: Readonly<Record<string, string>>;
}

/**
 * The broker, or the API that counts its in-flight jobs, cannot be reached: the restore answers 503
 * and the boot refuses, rather than guess that nothing is running.
 */
export class BrokerUnavailableError extends Error {
    /**
     * @param message - what could not be reached
     * @param cause - the underlying failure, when there is one
     */
    constructor(message: string, cause?: unknown) {
        super(message, { cause });
    }
}

/**
 * What the live entry adds around a build and a restore: the broker is part of the state a restore
 * has to put back. The in-memory demo has no broker, so it passes none.
 */
export interface BrokerGate {
    /** Resolves once no queue holds a message and no outbox row is pending; rejects on a timeout. */
    quiesce: () => Promise<void>;
    /** Empties every work, retry and dead-letter queue. */
    purge: () => Promise<void>;
}

/** The gate {@link installDemo} was given, if any; read by {@link buildOnce} and {@link runRestore}. */
let brokerGate: BrokerGate | undefined;

/** What has been built so far, by scenario name. A restore of a name in here is a replay. */
const copies = new Map<string, ScenarioCopy>();

/** The scenario last restored — what `GET /__test/scenario` is describing. */
let currentScenario: string | undefined;

/** The Express application, kept by {@link installDemo} for the flow runner's own listener. */
let demoApp: Express | undefined;

/**
 * Build `name` from scratch into the currently empty database, and keep a copy of the result.
 *
 * This is the expensive half of a restore, and the reason the copy exists at all: building `shop`
 * means fourteen password hashes and then several hundred HTTP requests driving the real
 * checkout, payment, shipping and refund flows (`scenarios/flows/`). None of that is idempotent —
 * checking out twice makes two orders — so it happens once and every later restore replays the
 * rows it produced.
 *
 * Empties the database itself, and only on the path that actually builds: `buildScenario` assumes
 * an empty one, so the emptying belongs to the build rather than to every caller — a replay's own
 * emptying is `restoreDatabaseCopy`'s.
 *
 * @param name - the scenario to build, or `undefined` for the registry's `DEFAULT_SCENARIO`
 * @throws {UnknownScenarioError} for a name `SCENARIOS` does not carry
 * @throws {Error} when the scenario has flows to drive and `installDemo` never handed over an app
 */
const buildOnce = (name: string | undefined): Promise<ScenarioCopy> =>
    Promise.resolve().then(() => {
        const requested = name ?? DEFAULT_SCENARIO;
        if (!isScenarioName(requested)) throw new UnknownScenarioError(requested);

        const known = copies.get(requested);
        if (known) return known;

        return emptyDatabase()
            .then(() => buildScenario(requested, demoApp))
            .then((subjects) =>
                // Before the snapshot: a row a worker is still about to rewrite must not be captured.
                (brokerGate?.quiesce() ?? Promise.resolve())
                    .then(() => captureDatabase())
                    .then((database) => {
                        const copy = { name: requested, database, subjects };
                        copies.set(requested, copy);
                        return copy;
                    })
            );
    });

/**
 * Empty every collection and put `scenario` back — built the first time, replayed after that.
 *
 * One emptying per restore, and it is `restoreDatabaseCopy`'s own: whichever branch
 * {@link buildOnce} took, what lands here is a copy to write over a cleared database.
 *
 * Never `dropDatabase()`: that clears each model's index build along with the data, so the next
 * write racing an unbuilt unique index would succeed where it should have been refused — see
 * `emptyDatabase`'s own docblock.
 *
 * Serialised through {@link restoreQueue} rather than run as called: `installDemo` has no queue of
 * its own, and two overlapping restores emptying and reseeding the same collections concurrently
 * would interleave their writes — and two concurrent replays of one copy would collide on `_id`.
 *
 * @param scenario - which scenario to put back
 * @throws {UnknownScenarioError} for a name `SCENARIOS` does not carry
 */
const runRestore = (scenario: string | undefined): Promise<void> =>
    buildOnce(scenario)
        // Before the rows go back: a job queued by the previous spec must not run against the restored database.
        .then((copy) => (brokerGate?.purge() ?? Promise.resolve()).then(() => copy))
        .then((copy) =>
            restoreDatabaseCopy(copy.database).then(() => {
                currentScenario = copy.name;
            })
        )
        .then(() => {
            clearDemoOutbox();
            // A time-travelling spec must not leave its future behind for the next one.
            getDemoClock()?.reset();
        })
        // A spent login or checkout budget must not outlive a restore: the keys are the same after a reseed.
        .then(() => resetMemoryRateLimitCounters())
        // A live run counts in Redis, which the line above cannot reach; `not-configured` for the in-memory demo.
        .then(() => clearRateLimitCounters(limitsRedisUrl()))
        .then(() => refreshLocaleOverrides())
        .then(() => clearCache())
        .then(() => undefined);

/** The tail of every restore issued so far — each new one chains onto it instead of racing it. */
let restoreQueue: Promise<void> = Promise.resolve();

/**
 * {@link runRestore}, queued behind whatever restore is already running.
 *
 * A failed restore must not wedge the ones behind it, so the queue itself never rejects — each
 * caller still sees its own restore's outcome through the promise this returns.
 *
 * @param scenario - which scenario to seed; `undefined` takes the registry's own default.
 * @throws {UnknownScenarioError} for a name `SCENARIOS` does not carry
 */
export const restoreScenario = (scenario?: string): Promise<void> => {
    const outcome = restoreQueue.then(() => runRestore(scenario));
    restoreQueue = outcome.then(
        () => undefined,
        () => undefined
    );
    return outcome;
};

/**
 * What `GET /__test/scenario` answers: which scenario is loaded, the logins, and a row id per
 * guarantee name.
 *
 * `accounts` comes from `scenarios/accounts.ts` as the `NODE_SEED_*` overrides resolved it, so the
 * paired frontend never keeps a second copy of a password. `subjects` merges the pinned ids with
 * the ones the flow runner recorded at boot — which is the only way an order id can be published
 * at all, since orders are produced rather than written.
 */
const describeScenario = (): Record<string, unknown> => ({
    scenario: currentScenario,
    accounts: seedCredentials,
    subjects: currentScenario ? (copies.get(currentScenario)?.subjects ?? {}) : {}
});

/**
 * The demo clock, or the 501 a profile without one answers — in which case the caller stops.
 *
 * @param response - the response to refuse on
 * @returns the clock, or `undefined` after the refusal was sent
 */
const requireClock = (response: Response): DemoClock | undefined => {
    const clock = getDemoClock();
    if (!clock) rejectResponse(response, 501, ['this profile has no demo clock']);
    return clock;
};

/** The body of `POST /__test/restore`: which scenario to put back; absent means the default. */
const RESTORE_BODY = z.object({ scenario: z.string().optional() });

/** The body of `POST /__test/clock`: how far to move the clock forward, never back. */
const CLOCK_BODY = z.object({ advanceMs: z.number().nonnegative() });

/**
 * The job lever's lookup: each declared job under its URL segment (`reap:orders` → `reap-orders`).
 *
 * A map rather than an object: a lookup by an arbitrary segment must never find an inherited
 * property such as `constructor`.
 * @param jobs - every job the enabled modules declare
 */
const jobLevers = (jobs: readonly JobDeclaration[]): ReadonlyMap<string, JobDeclaration> =>
    new Map(jobs.map((job) => [job.name.replaceAll(':', '-'), job]));

/**
 * Mount the control routes — `createApp`'s `extension.install`, called by `run-server.ts` and `run-live.ts`.
 * @param app - the application being assembled
 * @param jobs - the declared jobs `POST /__test/jobs/:name` may run; each module's own, so a
 *   deleted module takes its lever with it
 * @param broker - the live entry's broker gate; the in-memory demo has no broker and passes none
 */
export const installDemo = (
    app: Express,
    jobs: readonly JobDeclaration[],
    broker?: BrokerGate
): void => {
    const levers = jobLevers(jobs);
    brokerGate = broker;

    /**
     * Kept for `buildOnce`: the flow runner drives the real application over real HTTP, on a
     * throwaway loopback listener of its own (`scenarios/flows/loopback.ts`).
     */
    demoApp = app;

    app.post('/__test/restore', (request: Request, response: Response) => {
        const body = RESTORE_BODY.safeParse(request.body ?? {});
        if (!body.success) {
            rejectResponse(response, 400, [z.prettifyError(body.error)]);
            return;
        }

        // An empty name is the frontend's live reset command with no scenario filled in: the default.
        restoreScenario(body.data.scenario || undefined)
            .then(() => response.status(204).end())
            .catch((error: unknown) => {
                if (error instanceof UnknownScenarioError) {
                    rejectResponse(response, 400, [error.message]);
                    return;
                }
                if (error instanceof BrokerUnavailableError) {
                    logger.error({
                        message: 'scenario restore refused: broker unreachable',
                        error
                    });
                    rejectResponse(response, 503, [error.message]);
                    return;
                }
                // Stryker disable next-line all
                logger.error({ message: 'scenario restore failed', error });
                rejectResponse(response, 500);
            });
    });

    app.get('/__test/scenario', (_request: Request, response: Response) => {
        response.json(describeScenario());
    });

    app.get('/__test/clock', (_request: Request, response: Response) => {
        const clock = requireClock(response);
        if (!clock) return;
        response.json({ now: clock.now().toISOString(), offsetMs: clock.offsetMs() });
    });

    app.post('/__test/clock', (request: Request, response: Response) => {
        const clock = requireClock(response);
        if (!clock) return;

        const body = CLOCK_BODY.safeParse(request.body ?? {});
        if (!body.success) {
            rejectResponse(response, 400, [z.prettifyError(body.error)]);
            return;
        }

        clock.advance(body.data.advanceMs);
        response.json({ now: clock.now().toISOString(), offsetMs: clock.offsetMs() });
    });

    app.get('/__test/jobs', (_request: Request, response: Response) => {
        response.json({ jobs: [...levers.keys()] });
    });

    app.post('/__test/jobs/:name', (request: Request, response: Response) => {
        // Express types a route parameter as `string | string[]`; this route has one plain segment.
        const name = String(request.params.name);

        Promise.resolve()
            .then(() => {
                const job = levers.get(name);
                if (!job) {
                    rejectResponse(response, 404, [`unknown job: ${name}`]);
                    return undefined;
                }
                // What the job resolves is its own count of what it swept, so a spec can assert it did something.
                return job.run().then((result) => {
                    response.json({ job: name, result });
                });
            })
            .catch((error: unknown) => {
                // Stryker disable next-line all
                logger.error({ message: 'demo job failed', job: name, error });
                rejectResponse(response, 500);
            });
    });

    // Levers a `tier:shop` module owns (e.g. the payments refund failure) mount themselves.
    installModuleLevers(app);

    /**
     * Only where the mail goes to the in-memory outbox. A live run sends through SMTP and reads
     * Mailpit, so an empty list here would look like "no mail was sent"; the route is absent instead.
     */
    if (mailConfig().NODE_MAIL_TRANSPORT === 'outbox')
        app.get('/__test/emails', (_request: Request, response: Response) => {
            response.json({ emails: readDemoOutbox() });
        });
};
