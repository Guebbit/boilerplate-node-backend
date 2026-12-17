#!/usr/bin/env tsx
/**
 * Whether any scheduled workflow of the account went to sleep — `npx tsx scripts/ci/schedule-watchdog.ts`.
 * GitHub disables a schedule after 60 days without repository activity and says nothing; a weekly
 * check that fell silent looks exactly like a weekly check that found nothing.
 *
 * Red when a workflow is `disabled_inactivity`, or when one with a cron that fires at least weekly
 * has no scheduled run in 8 days. Re-enabling stays the owner's click. Public data only: the token
 * the workflow holds is read-only and never needs to see a private repository.
 *
 * @see docs/reference/ops.md#the-red-run-alarm
 */
import { execFile } from 'node:child_process';
import path from 'node:path';
import { promisify } from 'node:util';
import { parse } from 'yaml';
import { z } from 'zod';

/** One day, in milliseconds. */
const DAY_MS = 24 * 60 * 60 * 1000;

/** How long a weekly schedule may go without a run before it is called asleep. */
const STALE_AFTER_DAYS = 8;

/** `execFile`, promise-shaped: arguments are passed as a list, never through a shell. */
const run = promisify(execFile);

/** The only part of a workflow file read here: `on.schedule` as a list of crons. */
const workflowSchedule = z.object({
    on: z.object({ schedule: z.array(z.object({ cron: z.string() })) })
});

/** One workflow of one repository, with what the verdict needs. */
export interface WatchedWorkflow {
    /** `owner/name`. */
    repo: string;
    /** The workflow file, `.github/workflows/<file>.yml`. */
    path: string;
    /** GitHub's state: `active`, `disabled_inactivity`, `disabled_manually`… */
    state: string;
    /** ISO-8601 time the workflow file first appeared. */
    createdAt: string;
    /** Has a cron that fires at least weekly. */
    weekly: boolean;
    /** ISO-8601 time of its newest `schedule` run, if it ever had one. */
    lastScheduledRun: string | undefined;
}

/**
 * Whether a workflow file has a cron that fires at least once a week: the day-of-month and month
 * fields are both `*`. A monthly sweep (`7 0 1 * *`) is not one.
 *
 * @param text - the workflow file's content
 */
export const hasWeeklyCron = (text: string): boolean => {
    const parsed = workflowSchedule.safeParse(parse(text));
    return (
        parsed.success &&
        parsed.data.on.schedule.some(({ cron }) => {
            const fields = cron.split(/\s+/);
            return fields[2] === '*' && fields[3] === '*';
        })
    );
};

/**
 * What is wrong, one line each.
 *
 * @param workflows - every workflow found
 * @param now - the current time, in milliseconds since the epoch
 * @returns nothing when every schedule is awake
 */
export const scheduleProblems = (workflows: readonly WatchedWorkflow[], now: number): string[] =>
    workflows.flatMap((workflow): string[] => {
        const name = `${workflow.repo} ${path.basename(workflow.path)}`;
        if (workflow.state === 'disabled_inactivity')
            return [
                `${name}: GitHub disabled it for inactivity; enable it again (Actions → the workflow → Enable).`
            ];
        const young = now - Date.parse(workflow.createdAt) < STALE_AFTER_DAYS * DAY_MS;
        const lastRun =
            workflow.lastScheduledRun === undefined
                ? undefined
                : Date.parse(workflow.lastScheduledRun);
        return workflow.state === 'active' &&
            workflow.weekly &&
            !young &&
            (lastRun === undefined || now - lastRun > STALE_AFTER_DAYS * DAY_MS)
            ? [
                  `${name}: a weekly schedule with no scheduled run in ${String(STALE_AFTER_DAYS)} days (last: ${workflow.lastScheduledRun ?? 'never'}).`
              ]
            : [];
    });

/**
 * GitHub CLI call, one output line per element. Arguments go as a list, never through a shell.
 * https://cli.github.com/manual/gh_api
 *
 * @param arguments_ - what follows `gh api`
 */
const gh = (...arguments_: string[]): Promise<string[]> =>
    run('gh', ['api', ...arguments_]).then(({ stdout }) => stdout.split('\n').filter(Boolean));

/**
 * Every workflow file of one repository, with its newest scheduled run and its cron. GitHub's own dynamic
 * workflows (Copilot, Dependabot) have no file and no schedule of ours.
 *
 * @param repo - `owner/name`
 */
const watchedIn = (repo: string): Promise<WatchedWorkflow[]> =>
    gh(
        '--paginate',
        `repos/${repo}/actions/workflows`,
        '--jq',
        '.workflows[] | select(.path | startswith(".github/workflows/")) | [.id, .path, .state, .created_at] | @tsv'
    ).then((rows) =>
        Promise.all(
            rows.map((row) => {
                const [id = '', file = '', state = '', createdAt = ''] = row.split('\t', 4);
                return Promise.all([
                    gh(
                        '-H',
                        'Accept: application/vnd.github.raw+json',
                        `repos/${repo}/contents/${file}`
                    ).then((lines) => hasWeeklyCron(lines.join('\n'))),
                    gh(
                        `repos/${repo}/actions/workflows/${id}/runs?event=schedule&per_page=1`,
                        '--jq',
                        '.workflow_runs[0].created_at // empty'
                    ).then((lines) => lines[0])
                ]).then(([weekly, lastScheduledRun]) => ({
                    repo,
                    path: file,
                    state,
                    createdAt,
                    weekly,
                    lastScheduledRun
                }));
            })
        )
    );

// Runs only as the entry point: a test imports the verdict without calling GitHub.
if (path.basename(process.argv[1] ?? '') === 'schedule-watchdog.ts') {
    const owner = process.env.GITHUB_REPOSITORY_OWNER ?? 'Guebbit';
    gh('--paginate', `users/${owner}/repos`, '--jq', '.[] | select(.archived | not) | .full_name')
        .then((repos) => Promise.all(repos.map((repo) => watchedIn(repo))))
        .then((perRepo) => {
            const workflows = perRepo.flat();
            for (const workflow of workflows)
                console.info(
                    `[schedule-watchdog] ${workflow.repo} ${path.basename(workflow.path)}: ${workflow.state}, ${workflow.weekly ? 'weekly' : 'not weekly'}, last scheduled run ${workflow.lastScheduledRun ?? 'never'}`
                );
            const problems = scheduleProblems(workflows, Date.now());
            for (const problem of problems) console.error(`[schedule-watchdog] ${problem}`);
            process.exitCode = problems.length === 0 ? 0 : 1;
        })
        .catch((error: unknown) => {
            console.error(
                `[schedule-watchdog] ${error instanceof Error ? error.message : String(error)}`
            );
            process.exitCode = 1;
        });
}
