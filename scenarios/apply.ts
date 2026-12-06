/**
 * Scenario seeder — `npm run scenario:apply`. Owns DATA; `db:sync` owns SCHEMA.
 *
 * The RUNNER, not the scenario: the gates, the connection, and one call into `buildScenario`.
 * `scenarios/index.ts`'s registry is the table of what that builds.
 *
 * Boots the app in-process:  `src/app.ts`'s `createApp()` is called for its `boot()` alone, never
 *                            `start()` — a container boot runs this BEFORE the server it seeds
 *                            for. The seed writes through the repositories, so it needs the
 *                            connections `boot()` opens and no listener.
 * Refuses production:        a boot-time seeder that can drop or overwrite one is a footgun.
 * Refuses a public password: outside development/test, where a fixed demo login is the point.
 * Refuses a non-empty one:   unless `--reset`.
 * Seed note:                `running` before the first write, `done` as the last. A boot that finds
 *                            `running` knows its own seed died (one seeder per database, restarted
 *                            seconds after a crash) and rebuilds, as `--reset` does. The wipe keeps
 *                            the note, so a death mid-wipe is still recognised next boot.
 *                            Empty ignores the note and cron's `leases` rows.
 * `--reset` also:             deletes the rate-limit counters, so spent budgets do not outlive the data.
 * Plain-text passwords:      the model's pre-save hook hashes them; a hash written by hand here
 *                            would drift from that hook, its plaintext unrecoverable.
 *
 * Usage:
 *   npm run scenario:apply [scenario]          # seed an empty database; defaults to `furnished`
 *   npm run scenario:apply:reset [scenario]    # empty it first
 *   npm run scenario:apply -- --describe-to=x  # also write the accounts and subjects to `x`
 */
import '@infrastructure/config/dotenv';
// Second, before anything that reads the environment as it loads: pins the mail and broker
// settings for this process.
import { deploymentRateLimitRedisUrl } from './support/scripted-environment';
// Before any model loads: Mongoose defaults are read at schema build.
import '@infrastructure/runtime/mongoose-boot';
// Registers the doubles a seed drives (the fake payment provider, the mail log) — see its header.
import './support/development-doubles';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import {
    SEED_MARKER_COLLECTION,
    emptyDatabase,
    isDatabaseEmpty,
    readSeedMarker,
    writeSeedMarker
} from './support/database-snapshot';
import { clearCache } from '@infrastructure/adapters/cache';
import { logger } from '@infrastructure/adapters/logger';
import { clearRateLimitCounters } from '@infrastructure/http/middlewares/rate-limit-store';
import { isRelaxedEnvironment, nodeEnvironment } from '@infrastructure/runtime/config';
import { runScript } from '../scripts/run-script';
import { DEFAULT_SCENARIO, isScenarioName, buildScenario } from '@scenarios/index';
import { seedCredentials } from '@scenarios/accounts';
import type { ModuleName } from '../src/modules';
import type { moduleFixtures } from './module-fixtures';

/**
 * Compile-time twin of the module registry: every `moduleFixtures` entry names a module this
 * build actually enables. A module seeding rows the app does not mount would write a collection
 * nothing serves, silently, since this runner only ever walks the table it is given.
 *
 * `scenarios/index.ts` cannot hold this check itself — only this file and `run-server.ts` may
 * reach `src/modules.ts` (`eslint.config.ts`'s boundaries). A `never` below is the compile error:
 * TypeScript names the offending key in the message, just before the build instead of after.
 */
type ModuleFixturesAreMounted = keyof typeof moduleFixtures extends ModuleName ? true : never;

/** Never read: assigning `true` is what makes the compiler evaluate {@link ModuleFixturesAreMounted}. */
// eslint-disable-next-line @typescript-eslint/no-unused-vars -- exists only to force the check above; never read
const moduleFixturesAreMounted: ModuleFixturesAreMounted = true;

/** `--reset`: empty the database before building, rather than refusing a non-empty one. */
const reset = process.argv.includes('--reset');

/** The one positional argument this CLI takes — everything else is a `--flag`. */
const scenarioArgument = process.argv.slice(2).find((argument) => !argument.startsWith('--'));

/**
 * `--describe-to=<file>`: where to write the JSON the demo profile's `GET /__test/scenario`
 * serves — the accounts and the subject ids.
 *
 * A file rather than stdout, because `npm run` prints its own banner lines there and the paired
 * frontend's antibot run (and the PHP twin) has to parse what comes back. `/__test/*` is never
 * mounted on a deployed backend, only by the `scenarios/` entries (`run-server.ts`, `run-live.ts`).
 */
const describeTo = process.argv
    .find((argument) => argument.startsWith('--describe-to='))
    ?.slice('--describe-to='.length);

/** The instance {@link seed} has booted — what the cleanup below has to shut down. */
let app: { stop: () => Promise<void> } | undefined;

/** Import the app and connect everything a request needs. */
const bootAppInProcess = () =>
    import('../src/app').then(({ createApp }) => {
        const instance = createApp();
        app = instance;
        return instance.boot();
    });

/** Boots the app, refuses the unsafe cases, then builds and applies the named scenario. */
async function seed() {
    if (scenarioArgument !== undefined && !isScenarioName(scenarioArgument)) {
        logger.warn(`scenario:apply refused to run: unknown scenario "${scenarioArgument}".`);
        return;
    }

    const scenarioName = scenarioArgument ?? DEFAULT_SCENARIO;

    await bootAppInProcess();

    const marker = await readSeedMarker();
    const rebuild = reset || marker === 'running';

    if (rebuild) {
        if (marker === 'running' && !reset)
            logger.warn('The last seed died before it finished: rebuilding.');
        // Before the wipe, so a death mid-wipe leaves `running` behind rather than "other data".
        await writeSeedMarker('running');
        await emptyDatabase([SEED_MARKER_COLLECTION]);
        logger.info('Database emptied.');

        /**
         * Only Redis-held counters can be reset from here, by SCAN + DEL under the limiter's own
         * prefix, never FLUSHALL. Without the URL in THIS process the counters may live in the
         * running server's memory, which a reseed cannot reach; an unreachable Redis leaves them
         * where they are. Both are warnings, not failures: the reset itself succeeded.
         */
        const counters = await clearRateLimitCounters(deploymentRateLimitRedisUrl);
        if (counters.status === 'not-configured')
            logger.warn(
                'Rate-limit counters NOT cleared: this process has no NODE_RATE_LIMIT_REDIS_URL, so it cannot tell where they live; if the server keeps them in memory, a reseed cannot reach them.'
            );
        else if (counters.status === 'cleared')
            logger.info(`Rate-limit counters cleared: ${counters.deleted} keys removed.`);
        else logger.warn('Rate-limit counters NOT cleared: Redis is unreachable.');
    } else if (marker === 'done' || !(await isDatabaseEmpty())) {
        /**
         * Warn and succeed, never throw: the compose `app` command is
         * `npm run db:bootstrap && <start the server>`, so a non-zero exit here would stop a
         * container whose database is already seeded from ever starting.
         */
        logger.info(
            `Seeding skipped: the database already holds data. Use "npm run scenario:apply:reset ${scenarioName}" to rebuild it.`
        );
        return;
    } else await writeSeedMarker('running');

    /**
     * `buildScenario` owns the whole scenario — the access model and every module's rows. This
     * runner names no scenario internals: it only calls whatever the registry maps the name to.
     * `tests/cross-cutting/scenario-fixtures.test.ts` refuses a `moduleFixtures` entry left behind
     * after the module it names is deleted.
     */
    const subjects = await buildScenario(scenarioName);

    /**
     * The fixtures went straight to Mongo, so answers cached before the seed are still served.
     *
     * Fails open, deliberately: seeding must succeed against a stack whose Redis is not up.
     * `reachable` is therefore read but never thrown on — it only decides which line gets
     * logged, so the fail-open is visible in the output instead of silently looking like a
     * cache that happened to be empty.
     */
    const { deleted, reachable } = await clearCache();
    if (reachable) logger.info(`Cache cleared after seeding: ${deleted} keys removed.`);
    else
        logger.warn(
            'Cache NOT cleared after seeding: Redis is unreachable. Seeding succeeded, but ' +
                'pre-seed responses will keep being served until their TTL expires.'
        );

    if (describeTo) {
        /**
         * A checkout that has never run the suite has no `reports/e2e/` yet, and `writeFile` does
         * not make parents. `recursive` also makes an existing directory a no-op.
         */
        await mkdir(path.dirname(describeTo), { recursive: true });
        await writeFile(
            describeTo,
            JSON.stringify({ scenario: scenarioName, accounts: seedCredentials, subjects }, null, 2)
        );
        logger.info(`Scenario description written to ${describeTo}.`);
    }

    // The very last write: anything short of it leaves `running` for the next boot to act on.
    await writeSeedMarker('done');

    logger.info(`Seeding "${scenarioName}" complete.`);
}

/**
 * Cleanup lives in the runner's `finally`, not at the end of `seed()`: a throw partway through would
 * skip it and leave the Mongo and Redis sockets open, hanging the process. `stop()` closes
 * everything `boot()` opened, the locale-refresh interval included. Nothing to do when a gate
 * returned before the app was imported.
 *
 * Exit:    `process.exit()`, not the bare promise `runScript` usually resolves into. Importing
 *          `../src/app` boots the whole application, and `stop()` closes what `boot()` opened but
 *          cannot vouch for every handle the import graph leaves behind (the OTel SDK, third-party
 *          timers), so the exit is forced rather than left to the event loop draining.
 * Safe:    `stop()` has already awaited `shutdownAnalytics()` and `shutdownTracing()`, the two
 *          steps with async transport writes in flight, so nothing is truncated.
 * Others:  every other `runScript` caller (`scripts/db/`, `scripts/ops/`) never imports
 *          `src/app.ts`, never boots it, and so `run-script.ts` stays on `process.exitCode`.
 */
/**
 * A boot-time seeder that can drop or overwrite a real database is a footgun, and its accounts
 * carry public passwords (`root@root.it` / `Demo-Admin1!` hands out the tenant owner and the
 * platform operator to anyone who reads this repo). So it runs only where `NODE_ENV` says
 * `development` or `test`: an unset value, `staging` and `production` all refuse.
 *
 * Checked BEFORE `runScript`, whose own environment gate would otherwise answer a deployment's
 * missing variables and hide the reason this script refuses.
 */
if (isRelaxedEnvironment()) {
    // `undefined`: the demo seeder, not a `docker/crontab` job — see `run-script.ts`.
    // eslint-disable-next-line @typescript-eslint/no-floating-promises -- runScript never rejects, and the then only exits the process
    void runScript(undefined, seed, () => app?.stop() ?? Promise.resolve()).then(() =>
        process.exit(process.exitCode ?? 0)
    );
} else {
    logger.warn(
        `scenario:apply refused to run: NODE_ENV is ${nodeEnvironment() || 'unset'}, not development or test.`
    );
    process.exit(1);
}
