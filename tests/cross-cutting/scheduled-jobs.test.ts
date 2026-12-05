// requires-any-module
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { resolveJobs } from '@kernel/registry';
import { appJobs } from '../../src/app/jobs';
import { enabledModules } from '../../src/modules';
import { looksLikeCron } from '../../scripts/docs/jobs-render';
import { REPO_ROOT } from '@tests/paths';

/**
 * Guard: every scheduled job is declared once, on a module manifest or in `src/app/jobs.ts`, and
 * is well-formed. `docker/crontab` and the ops jobs table are generated from those declarations
 * (`npm run regenerate`, held by `npm run check`), so the old "two files must agree"
 * checks became "the declarations obey the rules the generators assume".
 *
 * @see docs/reference/ops.md#scheduled-jobs
 */

/** Every job in the build, in the order the crontab lists them. */
const JOBS = [...appJobs, ...resolveJobs(enabledModules)];

describe('the declared jobs', () => {
    it('finds the jobs it means to check', () => {
        /**
         * A canary: an empty list must mean "the registry moved", not "everything agreed".
         * Exact floor for the core alone: the jobs no module owns plus `account`'s, `users`', `tasks`' overdue sweep and `webhooks`'.
         */
        expect(JOBS.length).toBeGreaterThanOrEqual(8);
    });

    it('names each job once', () => {
        const names = JOBS.map((job) => job.name);

        expect(new Set(names).size).toBe(names.length);
    });

    it.each(JOBS.map((job) => [job.name, job] as const))(
        '%s is a reap: or sweep: job with a five-field schedule and a summary',
        (_name, job) => {
            expect(job.name).toMatch(/^(?:reap|sweep):[\w-]+$/);
            expect(looksLikeCron(job.schedule)).toBe(true);
            expect(job.summary.length).toBeGreaterThan(10);
        }
    );

    /**
     * A shape check, not a cron parser: `<minute> <hour> * * *` is one run a day. Anything else
     * runs more often or less, and the 48 h default of `ScheduledJobStale` would page days late
     * (or, for a frequent sweep, never in time), so it says how long it may go.
     */
    it.each(
        JOBS.filter((job) => !/^\d+ \d+ \* \* \*$/.test(job.schedule)).map(
            (job) => [job.name, job] as const
        )
    )('%s does not run daily, so it declares its staleAfter or opts out', (_name, job) => {
        expect(job.staleAfter).toBeDefined();
    });

    it.each(JOBS.filter((job) => job.lease).map((job) => [job.name, job] as const))(
        '%s holds its lease for a positive time',
        (_name, job) => {
            expect(job.lease!.ttlMs).toBeGreaterThan(0);
        }
    );
});

/**
 * The production image copies `scripts/ops/` whole and no other script folder but `scripts/db/`,
 * so the one runner every job goes through has to live there.
 */
describe('every scheduled job ships in the production image', () => {
    const { scripts } = JSON.parse(readFileSync(path.join(REPO_ROOT, 'package.json'), 'utf8')) as {
        scripts: Record<string, string>;
    };

    it('starts every job through the runner under scripts/ops/', () => {
        expect(scripts.job).toBe('tsx scripts/ops/run-job.ts');
    });

    it('has cron start the same runner without npm, which the image does not carry', () => {
        const entries = readFileSync(path.join(REPO_ROOT, 'docker', 'crontab'), 'utf8')
            .split('\n')
            .filter((line) => line !== '' && !line.startsWith('#'));

        expect(entries.length).toBeGreaterThan(0);
        for (const entry of entries) expect(entry).not.toMatch(/\bnpm\b/);
        const crontab = entries.join('\n');
        expect(crontab).toContain('node --import tsx scripts/ops/run-job.ts');
    });
});
