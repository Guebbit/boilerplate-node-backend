/**
 * `.github/workflows/image-scan.yml` — the two pieces of it that decide what a red scheduled scan says: the
 * end date of the accepted holes, and the text of the issue. Both are read out of the workflow and run as GitHub does.
 */
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import { parse } from 'yaml';
import { z } from 'zod';
import { REPO_ROOT } from '../../../support/paths';

/** The part of the workflow read here: each job's steps, with their shell text or their script. */
const { jobs } = z
    .object({
        jobs: z.record(
            z.string(),
            z.object({
                steps: z.array(
                    z.object({
                        name: z.string(),
                        run: z.string().optional(),
                        with: z.object({ script: z.string().optional() }).optional()
                    })
                )
            })
        )
    })
    .parse(parse(readFileSync(path.join(REPO_ROOT, '.github/workflows/image-scan.yml'), 'utf8')));

/**
 * One named step of a job.
 *
 * @throws {Error} naming the step, when it was renamed
 */
const step = (job: string, name: string) => {
    const found = jobs[job]?.steps.find((candidate) => candidate.name === name);
    if (found === undefined) throw new Error(`image-scan.yml: no step "${name}" in ${job}`);
    return found;
};

/** The gate. */
const SCAN = step('build-and-scan', 'Scan the image with Grype').name;

/** The date check. */
const END_DATE = step('build-and-scan', 'Check the end date of the accepted holes');

/** A step that can fail beside the two that answer. */
const UPLOAD = step('build-and-scan', 'Upload the SARIF to code scanning').name;

describe('the end date of the accepted holes', () => {
    let folder: string;

    /** Run the step's own shell text beside a list with this first line. */
    const run = (line: string) => {
        writeFileSync(
            path.join(folder, '.github/grype/backup-known.yaml'),
            `${line}\nignore: []\n`
        );
        return spawnSync('bash', ['-e', '-c', END_DATE.run ?? 'false'], {
            cwd: folder,
            encoding: 'utf8'
        });
    };

    beforeEach(() => {
        folder = mkdtempSync(path.join(os.tmpdir(), 'image-scan-date-'));
        mkdirSync(path.join(folder, '.github/grype'), { recursive: true });
    });

    afterEach(() => rmSync(folder, { recursive: true, force: true }));

    it('fails once it has passed, naming the date, and passes before', () => {
        const passed = run('# known-until: 2020-01-31');

        expect(passed.status).toBe(1);
        expect(passed.stderr).toContain('expired on 2020-01-31');
        expect(run('# known-until: 2999-01-31').status).toBe(0);
    });

    it('fails when the list has no date', () => {
        expect(run('# no date').status).toBe(1);
    });
});

/** A finished job as GitHub lists it, with the names of the steps that failed. */
const job = (name: string, ...failed: string[]) => ({
    name,
    conclusion: 'failure',
    steps: failed.map((failedStep) => ({ name: failedStep, conclusion: 'failure' }))
});

/** The report the backup image's cell left. */
const REPORT = '### backup\n\n| High | `restic` | GO-2026-7051 | Go 1.27.5 |';

/** The reports on disk, by image: `docs` left the empty file of a scan that broke, `runtime` left none. */
const REPORTS = new Map([
    ['reports/image-scan-report-backup/grype-report.md', REPORT],
    ['reports/image-scan-report-docs/grype-report.md', '']
]);

/**
 * Runs the workflow's own script over these jobs.
 *
 * @returns the text it hands to the issue
 */
const issueText = async (...listed: ReturnType<typeof job>[]): Promise<string> => {
    const setOutput = jest.fn();
    await vm.runInNewContext(
        `(async () => {${step('image-scan-notify', 'Name the failed cells').with?.script ?? ''}})()`,
        {
            context: { repo: { owner: 'o', repo: 'r' }, runId: 1 },
            core: { setOutput },
            github: {
                rest: {
                    actions: {
                        listJobsForWorkflowRun: () => Promise.resolve({ data: { jobs: listed } })
                    }
                }
            },
            require: () => ({
                existsSync: (file: string) => REPORTS.has(file),
                readFileSync: (file: string) => REPORTS.get(file)
            })
        }
    );
    expect(setOutput).toHaveBeenCalledWith('details', expect.any(String));
    return z.tuple([z.string(), z.string()]).parse(setOutput.mock.calls[0])[1];
};

describe('the text of the issue', () => {
    it('prints the report of an image whose scan found holes', async () => {
        const text = await issueText(job('build-and-scan (backup)', SCAN));

        expect(text).toContain('Holes to repair');
        expect(text).toContain(REPORT);
        expect(text).not.toContain('failed to build or scan');
    });

    it('says that the accepted holes ended, apart from holes and broken builds', async () => {
        const text = await issueText(job('build-and-scan (backup)', END_DATE.name));

        expect(text).toContain('have reached their end date');
        expect(text).not.toContain('Holes to repair');
        expect(text).not.toContain('failed to build or scan');
    });

    it('never reads a broken build, a broken third-party scan or a lost runner as a hole', async () => {
        const text = await issueText(
            job('build-and-scan (runtime)', 'Build the runtime image'),
            job('third-party (redis-8)', 'Scan redis-8 with Grype'),
            job('build-and-scan (docs)')
        );

        expect(text).not.toContain('Holes to repair');
        expect(text).toContain('- runtime\n- redis-8\n- docs');
    });

    it('keeps the holes of an image whose upload failed too, and lists it as broken', async () => {
        const text = await issueText(job('build-and-scan (backup)', SCAN, UPLOAD));

        expect(text).toContain(REPORT);
        expect(text).toMatch(/failed to build or scan[^\n]*\n- backup/);
    });

    it('says all three when the scan, the end date and another step failed', async () => {
        const text = await issueText(job('build-and-scan (backup)', SCAN, END_DATE.name, UPLOAD));

        expect(text).toContain(REPORT);
        expect(text).toContain('have reached their end date');
        expect(text).toMatch(/failed to build or scan[^\n]*\n- backup/);
    });

    it('reads a failed scan that left no report as a broken check, never as holes', async () => {
        const text = await issueText(
            job('build-and-scan (runtime)', SCAN),
            job('build-and-scan (docs)', SCAN)
        );

        expect(text).not.toContain('Holes to repair');
        expect(text).toContain('- runtime\n- docs');
    });
});
