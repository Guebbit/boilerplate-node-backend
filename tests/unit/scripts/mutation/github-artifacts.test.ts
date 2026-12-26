/**
 * `scripts/mutation/github-artifacts.ts` — which uploaded report `npm run mutation:pull` takes.
 *
 * Driven against synthetic artifact lists, never GitHub: the download half
 * (`scripts/mutation/pull-report.ts`) is a thin wrapper over the GitHub CLI.
 */
import type { GitHubArtifact } from '../../../../scripts/mutation/github-artifacts';
import {
    CORE_REPORT_ARTIFACT,
    REPORT_ARTIFACT,
    newestReport
} from '../../../../scripts/mutation/github-artifacts';

/** The repository the runs belong to: this one. */
const OWN_REPOSITORY = 1;

/** A fork of it, whose pull request runs are listed among ours. */
const FORK = 2;

/**
 * A report artifact uploaded by a sweep of `main`, with whatever the case changes.
 *
 * @param runId - the uploading run, which is also what tells the cases apart
 * @param createdAt - ISO-8601 upload time
 * @param overrides - the fields the case is about
 * @returns one artifact as GitHub lists it
 */
const artifact = (
    runId: number,
    createdAt: string,
    overrides: Partial<Omit<GitHubArtifact, 'workflow_run'>> & {
        branch?: string;
        headRepository?: number;
    } = {}
): GitHubArtifact => ({
    name: overrides.name ?? REPORT_ARTIFACT,
    expired: overrides.expired ?? false,
    created_at: createdAt,
    workflow_run: {
        id: runId,
        head_branch: overrides.branch ?? 'main',
        repository_id: OWN_REPOSITORY,
        head_repository_id: overrides.headRepository ?? OWN_REPOSITORY
    }
});

describe('newestReport', () => {
    it('takes the newest upload, whatever order GitHub lists them in', () => {
        const chosen = newestReport([
            artifact(1, '2026-09-01T03:00:00Z'),
            artifact(3, '2026-11-01T03:00:00Z'),
            artifact(2, '2026-10-01T03:00:00Z')
        ]);

        expect(chosen).toHaveProperty('artifact.workflow_run.id', 3);
    });

    it('skips an artifact past its retention, which can no longer be downloaded', () => {
        const chosen = newestReport([
            artifact(1, '2026-09-01T03:00:00Z'),
            artifact(2, '2026-10-01T03:00:00Z', { expired: true })
        ]);

        expect(chosen).toHaveProperty('artifact.workflow_run.id', 1);
    });

    it('skips a run of another branch, whose scores belong to that branch’s code', () => {
        const chosen = newestReport([
            artifact(1, '2026-09-01T03:00:00Z'),
            artifact(2, '2026-10-01T03:00:00Z', { branch: 'feature' })
        ]);

        expect(chosen).toHaveProperty('artifact.workflow_run.id', 1);
    });

    it("skips a fork's newer run of its own main for our older one", () => {
        const chosen = newestReport([
            artifact(1, '2026-09-01T03:00:00Z'),
            artifact(2, '2026-10-01T03:00:00Z', { headRepository: FORK })
        ]);

        expect(chosen).toHaveProperty('artifact.workflow_run.id', 1);
    });

    it('skips a newer run that does not say whose code it ran', () => {
        const chosen = newestReport([
            artifact(1, '2026-09-01T03:00:00Z'),
            {
                ...artifact(2, '2026-10-01T03:00:00Z'),
                workflow_run: { id: 2, head_branch: 'main' }
            }
        ]);

        expect(chosen).toHaveProperty('artifact.workflow_run.id', 1);
    });

    it("skips another artifact, such as the diff job's partial report", () => {
        const chosen = newestReport([
            artifact(1, '2026-09-01T03:00:00Z'),
            artifact(2, '2026-10-01T03:00:00Z', { name: 'mutation-diff' })
        ]);

        expect(chosen).toHaveProperty('artifact.workflow_run.id', 1);
    });

    it('names none-uploaded when no sweep has uploaded one yet', () => {
        expect(newestReport([])).toEqual({ missing: 'none-uploaded' });
    });

    it('names none-uploaded when only other artifacts exist', () => {
        expect(
            newestReport([artifact(1, '2026-09-01T03:00:00Z', { name: 'mutation-diff' })])
        ).toEqual({
            missing: 'none-uploaded'
        });
    });

    it('names none-from-main when every report is from another branch', () => {
        expect(newestReport([artifact(1, '2026-09-01T03:00:00Z', { branch: 'feature' })])).toEqual({
            missing: 'none-from-main'
        });
    });

    it("names none-from-main when the only report is a fork's main", () => {
        expect(
            newestReport([artifact(1, '2026-09-01T03:00:00Z', { headRepository: FORK })])
        ).toEqual({ missing: 'none-from-main' });
    });

    it('names all-expired when every report from main is past its retention', () => {
        expect(newestReport([artifact(1, '2026-09-01T03:00:00Z', { expired: true })])).toEqual({
            missing: 'all-expired'
        });
    });

    it('names all-expired, not none-from-main, for an expired main report beside a fresh feature one', () => {
        expect(
            newestReport([
                artifact(1, '2026-09-01T03:00:00Z', { expired: true }),
                artifact(2, '2026-10-01T03:00:00Z', { branch: 'feature' })
            ])
        ).toEqual({ missing: 'all-expired' });
    });
});

describe('newestReport for core', () => {
    it("takes core's sweep and not the default branch's, though the default branch's is newer", () => {
        const chosen = newestReport(
            [
                artifact(1, '2026-10-04T00:07:00Z', { name: CORE_REPORT_ARTIFACT }),
                artifact(2, '2026-11-01T00:07:00Z')
            ],
            true
        );

        expect(chosen).toHaveProperty('artifact.workflow_run.id', 1);
    });

    it("leaves core's sweep alone without the flag", () => {
        const chosen = newestReport([
            artifact(1, '2026-09-01T00:07:00Z'),
            artifact(2, '2026-10-04T00:07:00Z', { name: CORE_REPORT_ARTIFACT })
        ]);

        expect(chosen).toHaveProperty('artifact.workflow_run.id', 1);
    });

    it('names none-uploaded when only the default branch has swept', () => {
        expect(newestReport([artifact(1, '2026-09-01T00:07:00Z')], true)).toEqual({
            missing: 'none-uploaded'
        });
    });
});
