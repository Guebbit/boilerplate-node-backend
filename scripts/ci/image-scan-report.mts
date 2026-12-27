#!/usr/bin/env tsx
/**
 * One image's scan as a table a person can act on: which program, which hole, which version repairs it.
 *
 *   node scripts/ci/image-scan-report.mts <title> <grype.json> > grype-report.md
 *
 * Grype's own table names the Go library, not the program that carries it. Listed: High or worse, with a
 * fix, critical first: what turns the scheduled scan red. A push scans more; the rest is in the SARIF.
 *
 * Read by `image-scan.yml` (the issue) and `scripts/security/pending-updates.sh` (the critical rows).
 * `.mts` and Node's built-ins only: the workflow runs it with plain `node`, with no install.
 *
 * @see docs/build/image-scan.md#the-report
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';

/** The severities that turn the scheduled scan red. */
const SEVERITIES = new Set(['Critical', 'High']);

/** The part of Grype's `-o json` document that is read. Accepted holes are already out of `matches`. */
interface GrypeReport {
    matches: {
        vulnerability: { id: string; severity: string; fix: { versions: string[] } };
        artifact: { name: string; type: string; locations: { path: string }[] };
        /** The nearest repaired version, of all those in `fix.versions`. */
        matchDetails: { fix?: { suggestedVersion?: string } }[];
    }[];
}

/** The heading (the image), and the file Grype wrote. */
const [title = '', file = ''] = process.argv.slice(2);

/** Grype's own file. One without `matches` throws in the loop below, so it never reads as "no holes". */
const report = JSON.parse(readFileSync(file, 'utf8')) as GrypeReport;

/** What repairs each hole of each program, by the row's first cells: Go and `x/net` often carry the same hole. */
const rows = new Map<string, Set<string>>();

for (const { vulnerability, artifact, matchDetails } of report.matches) {
    const { id, severity, fix } = vulnerability;
    if (!SEVERITIES.has(severity) || fix.versions.length === 0) continue;
    const program =
        artifact.type === 'go-module'
            ? path.basename(artifact.locations[0]?.path ?? artifact.name)
            : artifact.name;
    const cells = `| ${severity} | \`${program}\` | ${id} |`;
    // As code: a scoped package (`@scope/name`) written plainly in the public issue would notify an account.
    const library = artifact.name === 'stdlib' ? 'Go' : `\`${artifact.name}\``;
    const repair = matchDetails[0]?.fix?.suggestedVersion ?? fix.versions.join(' or ');
    rows.set(cells, (rows.get(cells) ?? new Set()).add(`${library} ${repair}`));
}

/** The table. The severity is the first cell, so sorting the rows puts critical first, then program by program. */
const table = [
    '| Severity | Program | Hole | Repaired in |',
    '| --- | --- | --- | --- |',
    ...[...rows]
        .map(([cells, repairs]) => `${cells} ${[...repairs].toSorted().join(', ')} |`)
        .toSorted()
];

console.log(
    [
        `### ${title}`,
        '',
        ...(rows.size === 0 ? ['Nothing high or critical with a fix.'] : table)
    ].join('\n')
);
