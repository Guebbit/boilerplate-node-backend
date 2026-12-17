#!/usr/bin/env tsx
/**
 * Dates the repo wrote down for looking again — `npm run check:expiry`. A finding ignored "until
 * 2027-01-31" or an exception to "review by" a day is only honest while someone reads the day: this
 * warns 14 days ahead and fails once the date has passed, so the renewal is a deliberate commit.
 *
 * Read: `# known-until:` in `.github/grype/*.yaml`, and in `docs/build/dependency-vetting.md` every
 * `Review by: <date>` line and every table row whose last column is headed `Review by`.
 *
 * The frontend carries a byte-identical copy of this file.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

/** One day, in milliseconds. */
const DAY_MS = 24 * 60 * 60 * 1000;

/** How many days ahead a date starts to warn. */
const WARN_DAYS = 14;

/** A date as the files write it. */
const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** One written-down date, and where to find it. */
export interface Expiry {
    /** `file: what` — enough to find the line. */
    label: string;
    /** `YYYY-MM-DD`, UTC. */
    date: string;
}

/**
 * Every expiry a file states.
 *
 * @param file - the repo-relative path, for the label
 * @param text - the file's content
 * @returns the dates found, in file order
 */
export const expiriesIn = (file: string, text: string): Expiry[] => {
    let tableHasReviewBy = false;
    return text.split('\n').flatMap((line): Expiry[] => {
        const known = /^#\s*known-until:\s*(\S+)/.exec(line)?.[1];
        if (known !== undefined) return [{ label: `${file}: known-until`, date: known }];
        const review = /^Review by:\s*(\S+?)\.?(?:\s|$)/.exec(line)?.[1];
        if (review !== undefined) return [{ label: `${file}: Review by`, date: review }];
        if (!line.startsWith('|')) {
            tableHasReviewBy = false;
            return [];
        }
        const cells = line
            .slice(1, line.lastIndexOf('|'))
            .split('|')
            .map((cell) => cell.trim());
        const last = cells.at(-1) ?? '';
        if (last === 'Review by') tableHasReviewBy = true;
        return tableHasReviewBy && DATE.test(last)
            ? [{ label: `${file}: ${(cells[0] ?? '').replaceAll('`', '')}`, date: last }]
            : [];
    });
};

/**
 * Which dates are close or past.
 *
 * @param entries - the dates found
 * @param today - `YYYY-MM-DD`, UTC
 * @returns `failures` for a passed date (or one that is not a date), `warnings` for one within 14 days
 */
export const judgeExpiries = (
    entries: Expiry[],
    today: string
): { failures: string[]; warnings: string[] } => {
    const failures: string[] = [];
    const warnings: string[] = [];
    for (const { label, date } of entries) {
        const daysLeft = Math.round((Date.parse(date) - Date.parse(today)) / DAY_MS);
        if (!DATE.test(date) || Number.isNaN(daysLeft))
            failures.push(`${label}: "${date}" is not a YYYY-MM-DD date`);
        else if (daysLeft < 0)
            failures.push(`${label}: expired on ${date}. Fix it, or renew the date on purpose.`);
        else if (daysLeft <= WARN_DAYS)
            warnings.push(`${label}: expires on ${date} (${String(daysLeft)} days).`);
    }
    return { failures, warnings };
};

// Runs only as the entry point: a test imports the two functions above without reading the repo.
if (path.basename(process.argv[1] ?? '') === 'known-until.ts') {
    const root = path.resolve(path.dirname(process.argv[1] ?? ''), '../..');
    const grypeDirectory = path.join(root, '.github/grype');
    const files = [
        ...(existsSync(grypeDirectory)
            ? readdirSync(grypeDirectory)
                  .filter((name) => name.endsWith('.yaml'))
                  .map((name) => `.github/grype/${name}`)
            : []),
        'docs/build/dependency-vetting.md'
    ];
    const entries = files.flatMap((file) =>
        expiriesIn(file, readFileSync(path.join(root, file), 'utf8'))
    );
    const { failures, warnings } = judgeExpiries(entries, new Date().toISOString().slice(0, 10));
    if (entries.length === 0) failures.push('no date found: the sweep reads nothing');
    for (const warning of warnings) console.warn(`[expiry] warning: ${warning}`);
    for (const failure of failures) console.error(`[expiry] ${failure}`);
    console.info(`[expiry] ${String(entries.length)} dates read.`);
    process.exitCode = failures.length > 0 ? 1 : 0;
}
