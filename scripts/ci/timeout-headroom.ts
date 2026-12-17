#!/usr/bin/env tsx
/**
 * How close each CI job runs to its `timeout-minutes`. A cap sized on a small tier fails on the largest
 * one (the shop's `container-gate` hit its 120 minutes), and a job that passes at 90 % of its cap is
 * a flake waiting for a slow runner. Prints a markdown table of the jobs at 50 % or more, the 75 %
 * ones flagged: the weekly `pending-updates` issue carries it.
 *
 * Read: for each workflow file of this repository and its paired frontend, the median duration of the
 * job in its last 10 successful runs, against the `timeout-minutes` the file sets.
 *
 * Environment: `GH_TOKEN`; `GITHUB_REPOSITORY`; `FRONTEND_REPO` and `FRONTEND_TOKEN` as in
 * `scripts/security/pending-updates.sh`.
 *
 * @see docs/build/dependency-vetting.md#pending-updates
 */
import { execFile } from 'node:child_process';
import path from 'node:path';
import { promisify } from 'node:util';
import { parse } from 'yaml';
import { z } from 'zod';

/** How many successful runs of each workflow are measured. */
const RUNS_SAMPLED = 10;

/** The share of its cap from which a job is listed. */
const SHOWN_FROM = 0.5;

/** The share of its cap from which a job is flagged. */
const FLAGGED_FROM = 0.75;

/** `execFile`, promise-shaped: arguments are passed as a list, never through a shell. */
const run = promisify(execFile);

/** The only part of a workflow file read here: each job's `timeout-minutes`, (an expression is read as none). */
const workflowJobs = z.object({
    jobs: z.record(
        z.string(),
        z.object({ 'timeout-minutes': z.union([z.number(), z.string()]).optional() })
    )
});

/** One job's measured minutes in one run: the longest of its matrix cells. */
export interface JobRun {
    /** The job's name in the run, matrix cell included: `build-and-scan (runtime)`. */
    name: string;
    minutes: number;
}

/** One row of the table. */
export interface HeadroomRow {
    workflow: string;
    job: string;
    medianMinutes: number;
    timeoutMinutes: number;
    /** `medianMinutes / timeoutMinutes`. */
    share: number;
}

/**
 * The middle value of a list.
 *
 * @param values - at least one number
 */
export const median = (values: readonly number[]): number => {
    const sorted = values.toSorted((a, b) => a - b);
    const middle = Math.floor(sorted.length / 2);
    return sorted.length % 2 === 1
        ? (sorted[middle] ?? 0)
        : ((sorted[middle - 1] ?? 0) + (sorted[middle] ?? 0)) / 2;
};

/**
 * The jobs of a workflow file that carry a plain `timeout-minutes`.
 *
 * @param text - the workflow file's content
 * @returns timeout by job id; empty for a file that is not a workflow
 */
export const timeoutsIn = (text: string): Map<string, number> => {
    const parsed = workflowJobs.safeParse(parse(text));
    return new Map(
        parsed.success
            ? Object.entries(parsed.data.jobs).flatMap(([id, job]): [string, number][] =>
                  typeof job['timeout-minutes'] === 'number' ? [[id, job['timeout-minutes']]] : []
              )
            : []
    );
};

/**
 * The rows for one workflow: each job with a timeout, by the median of its runs. A matrix job's cells
 * are one job (`id (cell)` → `id`); a run's job counts by its longest cell.
 *
 * @param workflow - the file's name, for the row
 * @param timeouts - {@link timeoutsIn} of the file
 * @param runs - the jobs of each sampled successful run
 */
export const headroomRows = (
    workflow: string,
    timeouts: ReadonlyMap<string, number>,
    runs: readonly (readonly JobRun[])[]
): HeadroomRow[] =>
    [...timeouts].flatMap(([job, timeoutMinutes]): HeadroomRow[] => {
        const perRun = runs.flatMap((jobs) => {
            const cells = jobs.filter(
                (cell) => cell.name === job || cell.name.startsWith(`${job} (`)
            );
            return cells.length === 0 ? [] : [Math.max(...cells.map((cell) => cell.minutes))];
        });
        if (perRun.length === 0) return [];
        const medianMinutes = median(perRun);
        return [
            { workflow, job, medianMinutes, timeoutMinutes, share: medianMinutes / timeoutMinutes }
        ];
    });

/**
 * The markdown for the issue.
 *
 * @param rows - every row, any order
 */
export const headroomTable = (rows: readonly HeadroomRow[]): string => {
    const near = rows
        .filter((row) => row.share >= SHOWN_FROM)
        .toSorted((a, b) => b.share - a.share);
    return near.length === 0
        ? `No job runs at ${String(SHOWN_FROM * 100)} % of its \`timeout-minutes\` or more.`
        : [
              '| Workflow | Job | Median (min) | Cap (min) | Share |',
              '| --- | --- | --- | --- | --- |',
              ...near.map(
                  (row) =>
                      `| ${row.workflow} | ${row.job} | ${row.medianMinutes.toFixed(1)} | ${String(row.timeoutMinutes)} | ${String(Math.round(row.share * 100))} %${row.share >= FLAGGED_FROM ? ' ⚠' : ''} |`
              )
          ].join('\n');
};

/**
 * GitHub CLI call, one output line per element. Arguments go as a list, never through a shell.
 * https://cli.github.com/manual/gh_api
 *
 * @param token - what `gh` authenticates with for this call
 * @param arguments_ - what follows `gh api`
 */
const gh = (token: string | undefined, ...arguments_: string[]): Promise<string[]> =>
    run('gh', ['api', ...arguments_], {
        env: { ...process.env, ...(token === undefined ? {} : { GH_TOKEN: token }) }
    }).then(({ stdout }) => stdout.split('\n').filter(Boolean));

/**
 * Every workflow file of one repository, measured.
 *
 * @param repo - `owner/name`
 * @param token - the token that can read it
 */
const measure = async (repo: string, token: string | undefined): Promise<HeadroomRow[]> => {
    const rows: HeadroomRow[] = [];
    const workflows = await gh(
        token,
        '--paginate',
        `repos/${repo}/actions/workflows`,
        '--jq',
        '.workflows[] | select(.path | startswith(".github/workflows/")) | select(.state == "active") | [.id, .path] | @tsv'
    );
    for (const line of workflows) {
        const [id = '', file = ''] = line.split('\t', 2);
        const source = await gh(
            token,
            '-H',
            'Accept: application/vnd.github.raw+json',
            `repos/${repo}/contents/${file}`
        );
        const timeouts = timeoutsIn(source.join('\n'));
        if (timeouts.size === 0) continue;
        const runIds = await gh(
            token,
            `repos/${repo}/actions/workflows/${id}/runs?status=success&per_page=${String(RUNS_SAMPLED)}`,
            '--jq',
            '.workflow_runs[].id'
        );
        const runs: JobRun[][] = [];
        for (const runId of runIds) {
            const jobs = await gh(
                token,
                `repos/${repo}/actions/runs/${runId}/jobs?per_page=100`,
                '--jq',
                '.jobs[] | select(.conclusion == "success" and .completed_at != null) | [.name, (((.completed_at | fromdate) - (.started_at | fromdate)) / 60)] | @tsv'
            );
            runs.push(
                jobs.map((job) => {
                    const [name = '', minutes = '0'] = job.split('\t', 2);
                    return { name, minutes: Number(minutes) };
                })
            );
        }
        rows.push(...headroomRows(path.basename(file), timeouts, runs));
    }
    return rows;
};

// Runs only as the entry point: a test imports the comparison without calling GitHub.
if (path.basename(process.argv[1] ?? '') === 'timeout-headroom.ts') {
    const backend = process.env.GITHUB_REPOSITORY;
    const frontend = process.env.FRONTEND_REPO ?? 'Guebbit/boilerplate-vue-frontend';
    if (backend === undefined)
        throw new Error('GITHUB_REPOSITORY is not set: pass the repository as owner/name.');
    // Repository by repository: GitHub's secondary rate limit dislikes a burst of parallel calls.
    measure(backend, undefined)
        .then((rows) =>
            measure(frontend, process.env.FRONTEND_TOKEN).then((frontendRows) => [
                rows,
                frontendRows
            ])
        )
        .then(([backendRows = [], frontendRows = []]) => {
            console.info(
                [
                    `### ${backend}`,
                    headroomTable(backendRows),
                    `### ${frontend}`,
                    headroomTable(frontendRows)
                ].join('\n\n')
            );
        })
        .catch((error: unknown) => {
            console.error(
                `[timeout-headroom] ${error instanceof Error ? error.message : String(error)}`
            );
            process.exitCode = 1;
        });
}
