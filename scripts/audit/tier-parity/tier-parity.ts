/**
 * @module
 * Tier parity: the files outside `src/modules/` are the same on every fork tier, apart from the
 * differences `tier-parity.yaml` names with a reason (`CLAUDE.md`: "keep shared files identical to
 * core; differences only in shop modules").
 *
 * Report only: it lists what differs, it never edits a branch. Run by `npm run audit:tier-parity`
 * and cited by the ddd-drift audit. The paired frontend carries a byte-identical copy of this file.
 */
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { parse as parseYaml } from 'yaml';
import { z } from 'zod';
import { gitEnvironment } from '../../git-base';

/** The shape of `tier-parity.yaml`. */
const configSchema = z.object({
    /** The tiers in merge-forward order; `ref` is the branch holding each one in this repo. */
    tiers: z.array(z.object({ name: z.string(), ref: z.string() })).min(2),
    /** Path prefixes that differ with the modules by design: counted, never listed. */
    counted: z.array(z.string()),
    /** One allowed difference: a path (a file, or a folder ending in `/`) between two tiers. */
    allowed: z.array(
        z.object({
            between: z.tuple([z.string(), z.string()]),
            path: z.string(),
            reason: z.string().min(1)
        })
    )
});

/** The parsed `tier-parity.yaml`. */
export type TierParityConfig = z.infer<typeof configSchema>;

/** What comparing one pair of neighbouring tiers found. */
export interface PairReport {
    /** The tier the diff starts from. */
    from: string;
    /** The tier the diff ends at. */
    to: string;
    /** How many differing files sit under a `counted` prefix. */
    counted: number;
    /** Differing files an allow-list entry explains, with its reason. */
    allowed: { path: string; reason: string }[];
    /** Differing files nothing explains: the findings. */
    unexplained: string[];
    /** Allow-list entries of this pair that match no differing file (the list went stale). */
    staleEntries: string[];
}

/**
 * Reads and checks `tier-parity.yaml`.
 *
 * @param file - where `tier-parity.yaml` sits
 * @returns the validated tiers and allow-list
 * @throws {ZodError} when the file does not match the schema
 */
export const loadConfig = (file: string): TierParityConfig =>
    configSchema.parse(parseYaml(readFileSync(file, 'utf8')));

/**
 * The files that differ between two branches outside `src/modules/`.
 *
 * @param repo - the repo directory
 * @param from - a ref
 * @param to - a ref
 * @returns repo-relative paths, sorted; a rename counts as a delete plus an add
 * @throws {Error} when git cannot resolve a ref
 */
export const differingFiles = (repo: string, from: string, to: string): string[] =>
    // `--name-only -z`: NUL-separated paths. `--no-renames`: every side of a move is listed.
    // `:!src/modules` is a git pathspec exclude. https://git-scm.com/docs/gitglossary#def_pathspec
    execFileSync(
        'git',
        ['diff', '--name-only', '-z', '--no-renames', from, to, '--', '.', ':!src/modules'],
        { cwd: repo, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024, env: gitEnvironment() }
    )
        .split('\0')
        .filter((file) => file !== '')
        .toSorted();

/**
 * True when `file` is `entry`, or sits inside the folder `entry` names (a trailing `/`).
 *
 * @param entry - a file path or a folder prefix
 * @param file - a repo-relative path
 * @returns whether the entry covers the file
 */
const covers = (entry: string, file: string): boolean =>
    entry.endsWith('/') ? file.startsWith(entry) : file === entry;

/**
 * Compares every pair of neighbouring tiers.
 *
 * @param repo - the repo directory, holding every tier's branch
 * @param config - the parsed `tier-parity.yaml`
 * @returns one report per pair, in tier order
 */
export const tierParity = (repo: string, config: TierParityConfig): PairReport[] =>
    config.tiers.slice(1).map((tier, index) => {
        // `slice(1)` pairs index n of the slice with tier n of the list: the tier before it.
        const previous = config.tiers[index];
        const files = differingFiles(repo, previous.ref, tier.ref);
        const inScope = files.filter((file) =>
            config.counted.every((prefix) => !covers(prefix, file))
        );
        const entries = config.allowed.filter(
            ({ between }) => between[0] === previous.name && between[1] === tier.name
        );
        const allowed = inScope.flatMap((path) => {
            const entry = entries.find((candidate) => covers(candidate.path, path));
            return entry ? [{ path, reason: entry.reason }] : [];
        });
        const explained = new Set(allowed.map(({ path }) => path));
        return {
            from: previous.name,
            to: tier.name,
            counted: files.length - inScope.length,
            allowed,
            unexplained: inScope.filter((path) => !explained.has(path)),
            staleEntries: entries
                .filter(({ path }) => inScope.every((file) => !covers(path, file)))
                .map(({ path }) => path)
        };
    });

/**
 * The report as the text an audit pastes: one section per pair.
 *
 * @param reports - the result of {@link tierParity}
 * @returns Markdown
 */
export const formatReport = (reports: PairReport[]): string =>
    reports
        .map((report) =>
            [
                `## ${report.from} → ${report.to}`,
                `- Unexplained differences: ${String(report.unexplained.length)}`,
                ...report.unexplained.map((file) => `    - \`${file}\``),
                `- Allowed: ${String(report.allowed.length)} (reasons in tier-parity.yaml)`,
                `- Counted, not listed (modules' docs, tests, images): ${String(report.counted)}`,
                ...report.staleEntries.map((entry) => `- Stale allow-list entry: \`${entry}\``)
            ].join('\n')
        )
        .join('\n\n');
