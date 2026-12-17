/**
 * @module
 * The shuffle seed of every backend test run: the commit's, so one commit is one order and a red
 * run is replayed with `--seed=<n>` by anyone on that commit. A new commit is a new order, so a
 * test that leans on its neighbour fails on the commit that makes it lean.
 *
 * Jest shuffles the tests INSIDE a file, never the files (`--randomize`).
 * The frontend derives its seed the same way, in its own `order-seed.ts`.
 * @see docs/reference/tests.md#order-dependence
 */
import { execFileSync } from 'node:child_process';
import { REPO_ROOT } from '../modules-on-disk';

/**
 * The seed a commit shuffles by: its first 28 bits, inside the 32-bit signed range jest accepts.
 *
 * @param sha - the commit's hex sha
 * @returns a non-negative integer
 */
export const seedOf = (sha: string): number => Number.parseInt(sha.slice(0, 7), 16);

/** The seed of the commit under test: `GITHUB_SHA` in CI (the PR's merge commit there), `HEAD` locally. */
export const commitSeed = (): number =>
    seedOf(
        process.env.GITHUB_SHA ??
            execFileSync('git', ['rev-parse', 'HEAD'], { cwd: REPO_ROOT, encoding: 'utf8' }).trim()
    );
