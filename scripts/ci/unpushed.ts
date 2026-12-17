#!/usr/bin/env tsx
/**
 * Warns, never fails, when commits have waited more than a day for a push — `npm run
 * check:unpushed`. A tier branch that lags origin by days is a reviewer reading old code and a
 * disk crash away from losing work. The age counts from the OLDEST commit no `origin` branch has.
 *
 * Skipped under CI (a checkout there is by definition on origin) and with no `origin` remote.
 *
 * The frontend carries a byte-identical copy of this file.
 */
import { execFileSync } from 'node:child_process';
import path from 'node:path';

/** One hour, in milliseconds. */
const HOUR_MS = 60 * 60 * 1000;

/** How old the oldest unpushed commit may be before the warning. */
const WARN_AFTER_HOURS = 24;

/**
 * The warning for commits origin has not seen, if the oldest of them is past a day.
 *
 * @param committedAt - commit times, in seconds since the epoch, of the commits origin lacks
 * @param now - the current time, in milliseconds since the epoch
 * @returns the warning text, or `undefined` when nothing is unpushed or nothing is old enough
 */
export const unpushedWarning = (committedAt: number[], now: number): string | undefined => {
    const hours = Math.floor((now - Math.min(...committedAt) * 1000) / HOUR_MS);
    return committedAt.length > 0 && hours >= WARN_AFTER_HOURS
        ? `${String(committedAt.length)} commit(s) not on origin, the oldest ${String(hours)} h old: push the branch.`
        : undefined;
};

// Runs only as the entry point: a test imports `unpushedWarning` without running git.
if (path.basename(process.argv[1] ?? '') === 'unpushed.ts' && process.env.CI === undefined) {
    const git = (...arguments_: string[]) =>
        execFileSync('git', arguments_, { encoding: 'utf8' }).trim();
    const times = git('remote').split('\n').includes('origin')
        ? git('log', 'HEAD', '--not', '--remotes=origin', '--format=%ct')
              .split('\n')
              .filter(Boolean)
              .map(Number)
        : [];
    const warning = unpushedWarning(times, Date.now());
    console.info(
        warning === undefined
            ? '[unpushed] nothing waits for a push.'
            : `[unpushed] warning: ${warning}`
    );
}
