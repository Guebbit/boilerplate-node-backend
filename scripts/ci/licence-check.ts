#!/usr/bin/env tsx
/**
 * The packages whose licence needs a person's look, as markdown for the CI job summary. It never fails
 * a build over a licence: a finding is a decision to record, not a red square.
 *
 * Read: `package-lock.json` (each entry's `license` and `dev` flag) and `.github/licence-allow.yml` (the
 * allowed licences, the `corrections` for a package that states none, the dated `exceptions`).
 * Both are read from the working directory.
 *
 * The frontend carries a byte-identical copy of this file.
 *
 * @see docs/build/dependency-audit.md#licence-report
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import satisfies from 'spdx-satisfies';
import { parse } from 'yaml';
import { z } from 'zod';

/**
 * Dev packages the docs site (`npm run docs:build`) pulls into what readers get: everything reachable from
 * these counts as shipped, whatever the lock says.
 */
const DOCS_SITE_ROOTS = ['mermaid', 'vitepress'];

/** A day, as the allow file writes it. */
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

/** `.github/licence-allow.yml`; an unknown key is a typo, so it is refused. */
export const allowFileSchema = z.strictObject({
    allow: z.array(z.string()),
    corrections: z.array(
        z.strictObject({
            package: z.string(),
            licence: z.string(),
            source: z.string(),
            checked: date
        })
    ),
    exceptions: z.array(
        z.strictObject({
            package: z.string(),
            licence: z.string(),
            reason: z.string(),
            reviewBy: date
        })
    )
});

/** The part of a v3 lockfile read here. */
const lockSchema = z.object({
    packages: z.record(
        z.string(),
        z.looseObject({
            version: z.string().optional(),
            license: z.string().optional(),
            dev: z.boolean().optional(),
            link: z.boolean().optional(),
            dependencies: z.record(z.string(), z.string()).optional(),
            optionalDependencies: z.record(z.string(), z.string()).optional()
        })
    )
});

/** The parsed allow file. */
export type AllowFile = z.infer<typeof allowFileSchema>;

/** The parsed lock. */
export type Lock = z.infer<typeof lockSchema>;

/** One package that needs a look. */
export interface Finding {
    name: string;
    version: string;
    /** The lock's `license`, empty when it states none. */
    licence: string;
    shipped: boolean;
    why: string;
}

/** One package a person already looked at. */
export interface Reviewed {
    name: string;
    version: string;
    licence: string;
    why: string;
}

/** The name of a package from its lock path: `node_modules/a/node_modules/@s/b` → `@s/b`. */
const nameOf = (lockPath: string): string =>
    lockPath.slice(lockPath.lastIndexOf('node_modules/') + 13);

/**
 * Where Node finds `name` from the package at `from`: the nearest `node_modules` first, then each parent's.
 *
 * @param from - the requiring package's lock path
 */
const resolveDependency = (lock: Lock, from: string, name: string): string | undefined => {
    let directory = from;
    for (;;) {
        const candidate = `${directory === '' ? '' : `${directory}/`}node_modules/${name}`;
        if (candidate in lock.packages) return candidate;
        if (directory === '') return undefined;
        const nested = directory.lastIndexOf('node_modules/');
        directory = nested <= 0 ? '' : directory.slice(0, nested - 1);
    }
};

/**
 * The lock paths of what we ship: every entry not marked `dev`, plus what the docs site reaches from
 * {@link DOCS_SITE_ROOTS} through `dependencies` and `optionalDependencies`. The docs part also counts the
 * build tools of vitepress: too much is the safe side here.
 */
export const shippedPackages = (lock: Lock): Set<string> => {
    const shipped = new Set<string>();
    const queue = Object.entries(lock.packages)
        .filter(([lockPath, entry]) => lockPath !== '' && entry.link !== true && entry.dev !== true)
        .map(([lockPath]) => lockPath);
    queue.push(
        ...DOCS_SITE_ROOTS.map((root) => `node_modules/${root}`).filter(
            (lockPath) => lockPath in lock.packages
        )
    );
    for (let lockPath = queue.pop(); lockPath !== undefined; lockPath = queue.pop()) {
        if (shipped.has(lockPath)) continue;
        shipped.add(lockPath);
        const entry = lock.packages[lockPath] ?? {};
        for (const name of Object.keys({
            ...entry.dependencies,
            ...entry.optionalDependencies
        })) {
            const found = resolveDependency(lock, lockPath, name);
            if (found !== undefined) queue.push(found);
        }
    }
    return shipped;
};

/**
 * Whether an SPDX expression is satisfied by the allowed licences. `spdx-satisfies` throws on a string that
 * is no SPDX expression (`AGPLv3.0`); that is an answer here, not an error.
 */
const isAllowed = (expression: string, allow: readonly string[]): boolean => {
    try {
        return satisfies(expression, allow);
    } catch {
        // Not an SPDX expression: the caller reports it as "not on the list".
        return false;
    }
};

/**
 * What needs a look, and what a person already looked at.
 *
 * @param today - `YYYY-MM-DD`, for the exceptions' review dates
 */
export const licenceFindings = (
    lock: Lock,
    allowFile: AllowFile,
    today: string
): { findings: Finding[]; reviewed: Reviewed[] } => {
    const shipped = shippedPackages(lock);
    const findings: Finding[] = [];
    const reviewed: Reviewed[] = [];
    for (const [lockPath, entry] of Object.entries(lock.packages)) {
        if (lockPath === '' || entry.link === true) continue;
        const name = nameOf(lockPath);
        const version = entry.version ?? '';
        const licence = entry.license ?? '';
        const finding = (why: string): Finding => ({
            name,
            version,
            licence,
            shipped: shipped.has(lockPath),
            why
        });
        if (entry.license === undefined) {
            const correction = allowFile.corrections.find((item) => item.package === name);
            if (correction === undefined) findings.push(finding('no licence field'));
            else
                reviewed.push({
                    name,
                    version,
                    licence: correction.licence,
                    why: `states none; ${correction.licence} read from ${correction.source} on ${correction.checked}`
                });
        } else if (!isAllowed(entry.license, allowFile.allow)) {
            const exception = allowFile.exceptions.find(
                (item) => item.package === name && item.licence === entry.license
            );
            if (exception === undefined) findings.push(finding('not on the list'));
            else if (exception.reviewBy < today)
                findings.push(finding(`review date passed (${exception.reviewBy})`));
            else
                reviewed.push({
                    name,
                    version,
                    licence,
                    why: `${exception.reason} (review by ${exception.reviewBy})`
                });
        }
    }
    return { findings, reviewed };
};

/** A table of findings: `Package | Version | Licence | Why`. */
const table = (rows: readonly Finding[]): string =>
    [
        '| Package | Version | Licence | Why |',
        '| --- | --- | --- | --- |',
        ...rows.map(
            (row) =>
                `| ${row.name} | ${row.version} | ${row.licence === '' ? '–' : row.licence} | ${row.why} |`
        )
    ].join('\n');

/** The markdown of the job summary. */
export const licenceReport = (result: ReturnType<typeof licenceFindings>): string => {
    const { findings, reviewed } = result;
    const inShipped = findings.filter((item) => item.shipped);
    const developmentOnly = findings.filter((item) => !item.shipped);
    return [
        '## Licences to review',
        ...(findings.length === 0
            ? ['Nothing to review.']
            : [
                  ...(inShipped.length > 0 ? ['### In what we ship', table(inShipped)] : []),
                  ...(developmentOnly.length > 0
                      ? ['### Development only', table(developmentOnly)]
                      : [])
              ]),
        ...(reviewed.length > 0
            ? [
                  [
                      '<details><summary>Already reviewed</summary>',
                      '',
                      ...reviewed.map(
                          (item) => `- ${item.name} ${item.version} (${item.licence}): ${item.why}`
                      ),
                      '',
                      '</details>'
                  ].join('\n')
              ]
            : []),
        ...(findings.length > 0
            ? [
                  'For each one: keep it (an exception with its reason in `.github/licence-allow.yml`), replace the package, or remove it.'
              ]
            : [])
    ].join('\n\n');
};

// Runs only as the entry point: a test imports the functions without reading the lock.
if (path.basename(process.argv[1] ?? '') === 'licence-check.ts') {
    try {
        const lock = lockSchema.parse(JSON.parse(readFileSync('package-lock.json', 'utf8')));
        const allowFile = allowFileSchema.parse(
            parse(readFileSync('.github/licence-allow.yml', 'utf8'))
        );
        console.info(
            licenceReport(licenceFindings(lock, allowFile, new Date().toISOString().slice(0, 10)))
        );
    } catch (error: unknown) {
        console.error(`[licence-check] ${error instanceof Error ? error.message : String(error)}`);
        process.exitCode = 1;
    }
}
