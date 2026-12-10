/**
 * @module
 * Repo paths the audit skills and registries cite (`scripts/audit/**`), resolved against the tier
 * that carries them — the audit half of `check-references.ts`.
 *
 * Checks:      a cited file or directory exists on this tier; a path under a YAML `frontend:` key,
 *              or spelled `<frontend directory>/…`, exists in the paired frontend (and is skipped
 *              when there is none).
 * Expands:     a `{a,b}` set, so each spelling is checked.
 * Does not:    check a `docs/…#anchor` (`code-citations.ts` already reads `scripts/`), a bare file
 *              name (a tool output or an example names no place), or a glob.
 * Skips:       a fenced block in markdown, and a `src/modules/<m>/…` path when this tier has no
 *              `<m>` module AND the line says "on a tier that has the `<m>` module".
 *              The tier-parity registry too: it names files of the other tiers on purpose, and its own
 *              tool reports an entry that matches nothing.
 *
 * @see docs/build/documentation-style.md#what-check-docs-references-sweeps
 */

import { allowed, claimsAPath, NOT_A_PATH, resolves, throughAliases } from './repo-references';

/** One audit file as the sweep reads it. */
export interface AuditFile {
    /** Repo-relative path, ending `.md` (a skill) or `.yaml` (a registry). */
    path: string;
    /** The file's text. */
    text: string;
}

/** What the tier's `scripts/audit/**` claims, and what it gets wrong. */
export interface AuditCitations {
    /** Every path claim found, resolved or not: the floor reads this so an empty sweep cannot pass. */
    citations: number;
    /** `file: path` for each claim that points at nothing. */
    dead: string[];
}

/** What a path is resolved against. */
export interface AuditContext {
    /** `tsconfig` path aliases, as `readAliases` returns them. */
    aliases: { prefix: string; target: string }[];
    /** Top-level directories of this repo. */
    roots: Set<string>;
    /** Every tail of every tracked path of this repo. */
    own: Set<string>;
    /** The same for the paired frontend, or `undefined` when it is not checked out. */
    peer: Set<string> | undefined;
    /** The directory the paired frontend sits in, which a path may start with to name it. */
    peerDirectory: string;
}

/** The allow-list of `tier-parity.ts`: it lists paths a later tier has, so a lower tier cannot resolve them. */
const TIER_PARITY_REGISTRY = 'scripts/audit/tier-parity/tier-parity.yaml';

/** Floor on the audit skills and registries read, set just under the smallest tier's count. */
const MIN_AUDIT_FILES = 18;

/** Floor on the paths those files cite, so a sweep that stops reading them cannot pass. */
const MIN_AUDIT_CITATIONS = 500;

/**
 * Whether the sweep read too little to vouch for the tier: a sweep that finds no audit file, or no
 * path in them, reports a clean tree forever.
 *
 * @param files - how many audit files were read
 * @param citations - how many paths they cited
 */
export const belowAuditFloor = (files: number, citations: number): boolean =>
    files < MIN_AUDIT_FILES || citations < MIN_AUDIT_CITATIONS;

/** The floors, for the refusal message. */
export const AUDIT_FLOORS = `${String(MIN_AUDIT_FILES)}/${String(MIN_AUDIT_CITATIONS)}`;

/** The candidate spans of one line: inline code in markdown, whitespace-separated tokens in YAML. */
const spansOf = (line: string, markdown: boolean): string[] =>
    markdown
        ? [...line.matchAll(/`([^`]+)`/g)].map(([, span]) => span)
        : line.split(/[\s(),;:'"[\]]+/);

/**
 * A span with its first `{a,b}` set expanded, recursively: `shared/{a,b}.yaml` names two files.
 * A span with no comma set comes back as it is.
 */
const expandBraces = (span: string): string[] => {
    const set = /\{([^{},]*(?:,[^{},]*)+)\}/.exec(span);
    if (!set) return [span];

    return set[1]
        .split(',')
        .flatMap((option) =>
            expandBraces(span.slice(0, set.index) + option + span.slice(set.index + set[0].length))
        );
};

/**
 * The repo path one span claims, or `undefined` when it claims none: a URL, a route, a flag, a
 * glob, a `#anchor`-only token, or a bare name with no `/`.
 */
const claimedPath = (span: string, context: AuditContext): string | undefined => {
    if (NOT_A_PATH.test(span) || /^(?:https?|mailto):/.test(span)) return undefined;
    if (/^[/.]/.test(span)) return undefined;

    // A `:line` or `#anchor` locator rides along with the path; the file is the claim.
    const claimed = span
        .split('#', 1)[0]
        .split(':', 1)[0]
        .replaceAll(/[,.;]+$/g, '')
        .replaceAll(/\/+$/g, '');
    if (!claimed.includes('/') || claimed.startsWith('-') || claimed.startsWith('$'))
        return undefined;

    const through = throughAliases(context.aliases, claimed);
    return through && claimsAPath(context.roots, through) && !allowed(through)
        ? through
        : undefined;
};

/**
 * Whether the line says "on a tier that has the `<module>` module" — the backticks optional, so a
 * YAML comment and a markdown sentence both qualify.
 */
const saysTierHas = (line: string, module: string): boolean =>
    new RegExp(`on a tier that has the \`?${module}\`? module`, 'i').test(line);

/**
 * The claim as the file it names, spelled for a finding, when that file does not exist — resolved
 * in the paired frontend for a `frontend:` block or a path starting with its directory, else here.
 * `undefined` when it exists, when it names the frontend and there is none to look in, and when it
 * sits under a module that tier lacks on a line that says so.
 */
const unresolved = (
    claimed: string,
    line: string,
    inFrontend: boolean,
    context: AuditContext
): string | undefined => {
    const named = claimed.startsWith(`${context.peerDirectory}/`);
    const there = inFrontend || named;
    const tail = named ? claimed.slice(context.peerDirectory.length + 1) : claimed;
    if (there && !context.peer) return undefined;

    const tree = there ? (context.peer ?? context.own) : context.own;
    const module = /^src\/modules\/([^/]+)(?:\/|$)/.exec(tail)?.[1];
    // A module this tier lacks, named on a line that says "on a tier that has it": true, not stale.
    if (module && !tree.has(`src/modules/${module}`) && saysTierHas(line, module)) return undefined;

    return resolves(tree, tail) ? undefined : `${there ? 'frontend ' : ''}${tail}`;
};

/** One file's claims and its dead ones. Markdown skips fenced blocks; YAML tracks `frontend:` blocks. */
const deadInFile = (file: AuditFile, context: AuditContext): AuditCitations => {
    const result: AuditCitations = { citations: 0, dead: [] };
    const markdown = file.path.endsWith('.md');
    let inFence = false;
    // Indent of the YAML `frontend:` key whose block is being read, or -1 outside one.
    let frontendIndent = -1;

    for (const line of file.text.split('\n')) {
        if (markdown && /^\s*(?:```|~~~)/.test(line)) inFence = !inFence;
        if (inFence) continue;

        const indent = line.length - line.trimStart().length;
        if (!markdown && line.trim() !== '') {
            if (/^\s*frontend:\s*$/.test(line)) frontendIndent = indent;
            else if (indent <= frontendIndent) frontendIndent = -1;
        }
        const inFrontend = frontendIndent >= 0 && indent > frontendIndent;

        for (const span of spansOf(line, markdown).flatMap((one) => expandBraces(one))) {
            const claimed = claimedPath(span, context);
            if (!claimed) continue;

            result.citations += 1;
            const dead = unresolved(claimed, line, inFrontend, context);
            if (dead) result.dead.push(`${file.path}: ${dead}`);
        }
    }

    return result;
};

/**
 * Every path claim in the given audit files that resolves to nothing.
 *
 * @param files - the tier's tracked `scripts/audit/**` markdown and YAML files
 * @param context - the trees a claim resolves against
 * @returns the number of claims read and the dead ones, in file order
 */
export const deadAuditCitations = (files: AuditFile[], context: AuditContext): AuditCitations => {
    const parts = files
        .filter((file) => file.path !== TIER_PARITY_REGISTRY)
        .map((file) => deadInFile(file, context));

    return {
        citations: parts.reduce((sum, part) => sum + part.citations, 0),
        dead: parts.flatMap((part) => part.dead)
    };
};
