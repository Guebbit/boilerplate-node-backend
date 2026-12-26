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
        /** The branch the run measured. A fork can use the same name, so it does not say whose. */
        head_branch: string;
        /** The repository the run belongs to: this one. */
        repository_id?: number;
        /** The repository the measured code came from: a fork's own id on a fork's pull request. */
        head_repository_id?: number;
    };
}

/** Why no report can be downloaded, in the order the walk rules them out. */
export type MissingReason = 'none-uploaded' | 'none-from-main' | 'all-expired';

/** What {@link newestReport} answers: the artifact to download, or the reason there is none. */
export type NewestReport = { artifact: GitHubArtifact } | { missing: MissingReason };

/**
 * The newest report a scheduled sweep (run on {@link REPORT_BRANCH}) uploaded that can still be downloaded.
 *
 * A run on another branch, or on a fork's `main`, is skipped: its report measures that code, not the
 * sweep's. Check order: no artifact with the name, then none from our own `main`, then every one of
 * those expired.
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
        ({ workflow_run: run }) =>
            run.head_branch === REPORT_BRANCH &&
            // Optional in GitHub's schema, and two missing ids would be equal: an unnamed repository is refused.
            typeof run.head_repository_id === 'number' &&
            run.head_repository_id === run.repository_id
    );
    if (fromMain.length === 0) return { missing: 'none-from-main' };
    const artifact = fromMain
        .filter((candidate) => !candidate.expired)
        .toSorted((a, b) => b.created_at.localeCompare(a.created_at))
        .at(0);
    return artifact ? { artifact } : { missing: 'all-expired' };
};
