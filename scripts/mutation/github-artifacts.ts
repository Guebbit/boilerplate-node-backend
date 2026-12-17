/**
 * @module
 * Which `mutation-report` artifact `npm run mutation:pull` downloads.
 *
 * Pure: `pull-report.ts` does the GitHub calls and the file writes.
 * @see docs/build/mutation-testing.md#the-github-sweep
 */

/** The artifact the sweep's merge job uploads: the merged `mutation.json` and its `index.html`. */
export const REPORT_ARTIFACT = 'mutation-report';

/** Core's sweep uploads under its own name: its cron runs on the default branch, so only the name tells the two apart. */
export const CORE_REPORT_ARTIFACT = 'mutation-report-core';

/**
 * The artifact name a pull wants.
 *
 * @param core - core's report (`--core`), not the default branch's
 */
export const reportArtifact = (core: boolean): string =>
    core ? CORE_REPORT_ARTIFACT : REPORT_ARTIFACT;

/** The branch whose scheduled runs upload a report: the default branch, for core's cron too. */
const REPORT_BRANCH = 'main';

/**
 * One artifact, as GitHub's "list artifacts for a repository" endpoint returns it — only the fields
 * read here.
 * https://docs.github.com/en/rest/actions/artifacts#list-artifacts-for-a-repository
 */
export interface GitHubArtifact {
    /** The artifact's name: {@link reportArtifact}'s for the ones this module wants. */
    name: string;
    /** Past its retention: still listed, no longer downloadable. */
    expired: boolean;
    /** ISO-8601 upload time. */
    created_at: string;
    /** The run that uploaded it. */
    workflow_run: {
        /** The run's id — what `gh run download` takes. */
        id: number;
        /** The branch the run measured. */
        head_branch: string;
    };
}

/** Why no report can be downloaded, in the order the walk rules them out. */
export type MissingReason = 'none-uploaded' | 'none-from-main' | 'all-expired';

/** What {@link newestReport} answers: the artifact to download, or the reason there is none. */
export type NewestReport = { artifact: GitHubArtifact } | { missing: MissingReason };

/**
 * The newest report a scheduled sweep (run on {@link REPORT_BRANCH}) uploaded that can still be downloaded.
 *
 * A run on another branch is skipped: its report measures that branch's code, not the sweep's.
 * Check order: no artifact with the name, then none from `main`, then every `main` one expired.
 *
 * @param artifacts - every artifact GitHub listed, in any order
 * @param core - take core's sweep (`mutation-report-core`), not the default branch's
 * @returns `{ artifact }` to download, or `{ missing }` naming the first rule that emptied the list
 */
export const newestReport = (artifacts: readonly GitHubArtifact[], core = false): NewestReport => {
    const name = reportArtifact(core);
    const named = artifacts.filter((artifact) => artifact.name === name);
    if (named.length === 0) return { missing: 'none-uploaded' };
    const fromMain = named.filter(
        (artifact) => artifact.workflow_run.head_branch === REPORT_BRANCH
    );
    if (fromMain.length === 0) return { missing: 'none-from-main' };
    const artifact = fromMain
        .filter((candidate) => !candidate.expired)
        .toSorted((a, b) => b.created_at.localeCompare(a.created_at))
        .at(0);
    return artifact ? { artifact } : { missing: 'all-expired' };
};
