#!/usr/bin/env tsx
/**
 * Every file path the docs CLAIM exists, checked against the files that do — `npm run
 * check`. `docs:build` refuses a dead LINK; this refuses a dead FACT.
 *
 * What is swept and why each narrowing matters is on the page below. The audit skills and
 * registries under `scripts/audit/` are swept too, by `scripts/docs/audit-citations.ts`.
 *
 * The floors below are the point. A sweep that silently reads zero pages reports a clean tree
 * forever, which is worse than no sweep — see `TierWallsTest`'s canary for the same guard.
 *
 * @see docs/build/documentation-style.md#what-check-docs-references-sweeps
 */

import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { resolveFrontendPath, DEFAULT_FRONTEND_PATH } from '../pairing/paired-frontend-path';
import {
    ALLOWED,
    allowed,
    NOT_A_PATH,
    trackedTargets,
    resolves,
    claimsAPath,
    readAliases,
    throughAliases,
    gitEnvironment
} from './repo-references';
import { REPO_ROOT as ROOT } from '../modules-on-disk';
import { AUDIT_FLOORS, belowAuditFloor, deadAuditCitations } from './audit-citations';
import { anchorlessSeeTags, deadCodeCitations, headingSlugs } from './code-citations';
import { missingFrontMatter, missingScripts } from './document-facts';

/** The paired repo, addressed in prose by the directory it actually sits in. */
const PEER_DIRECTORY = path.basename(DEFAULT_FRONTEND_PATH);

/**
 * The floors. Set just under what the tree currently holds, so ordinary editing never trips them
 * and a sweep that stops seeing the docs does. Raise them when the docs grow; never lower them to
 * make a run pass.
 */
const MIN_PAGES = 90;

/** Floor on how many references the sweep must find, so an empty sweep cannot pass. */
const MIN_REFERENCES = 300;

/** Opt-out for a line that names an absent path deliberately. See the module header. */
const IGNORE_LINE = '<!-- doc-paths:ignore -->';

/** One unresolved claim, and the page that makes it. */
interface Finding {
    /** The docs page that makes the claim. */
    page: string;
    /** The path (and anchor) it names that does not resolve. */
    token: string;
}

/**
 * Normalize one inline code span into the path it claims (with any `#anchor` kept, separately),
 * or `undefined` when it claims none.
 *
 * Trailing `:42` / `:functionName` is a locator within a file, not part of it, and a trailing
 * slash is a directory's punctuation. The `#anchor`, unlike those two, is itself a claim — a page
 * this repo can check once the target is a page it tracks — so it survives to {@link tokenOf}.
 */
const toPath = (span: string): { path: string; anchor?: string } | undefined => {
    if (NOT_A_PATH.test(span)) return undefined;
    if (/^(?:https?|mailto):/.test(span)) return undefined;
    // VitePress resolves these against the page, and `docs:build` already fails on a dead one.
    if (span.startsWith('./') || span.startsWith('../')) return undefined;
    // An HTTP route. The contract owns those, and `lint:openapi` refuses one that does not exist.
    if (span.startsWith('/')) return undefined;

    const [beforeAnchor, anchor] = span.split('#', 2);
    const path = beforeAnchor
        .split(':', 1)[0]
        .replaceAll(/[,.;]+$/g, '')
        .replaceAll(/\/+$/g, '');
    if (!path || path.startsWith('-') || path.startsWith('$')) return undefined;

    return { path, anchor };
};

/** What one page's inline code spans resolve to: the paths it claims, filtered to the real ones. */
interface Scan {
    /** Every path claim on the page that resolves to a real file. */
    tokens: string[];
    /** The claims that do not resolve. */
    findings: string[];
}

/** Everything a page claims and everything it gets wrong — one page, so the caller stays flat. */
const scanPage = (
    markdown: string,
    context: {
        aliases: { prefix: string; target: string }[];
        roots: Set<string>;
        own: Set<string>;
        peer: Set<string> | undefined;
        anchorsOf: (ownPath: string) => Set<string> | undefined;
    }
): Scan => {
    const scan: Scan = { tokens: [], findings: [] };

    /**
     * Line by line, so the opt-out marker can scope to the one claim that needs it rather than to
     * a whole page.
     */
    for (const line of markdown.split('\n')) {
        if (line.includes(IGNORE_LINE)) continue;

        for (const [, span] of line.matchAll(/`([^`]+)`/g)) {
            const claim = tokenOf(span, context.aliases, context.roots);
            if (!claim) continue;

            scan.tokens.push(claim.path);
            if (!isReal(claim, context.own, context.peer, context.anchorsOf))
                scan.findings.push(claim.anchor ? `${claim.path}#${claim.anchor}` : claim.path);
        }
    }

    return scan;
};

/** One code span's path claim, and any `#anchor` locator riding along with it. */
interface Claim {
    /** The claimed repo path. */
    path: string;
    /** The `#heading` locator riding along with it. */
    anchor?: string;
}

/** One code span reduced to the repo path (and anchor) it claims, or nothing when it claims none. */
const tokenOf = (
    span: string,
    aliases: { prefix: string; target: string }[],
    roots: Set<string>
): Claim | undefined => {
    const claimed = toPath(span);
    if (!claimed) return undefined;

    const path = throughAliases(aliases, claimed.path);
    if (!path || !claimsAPath(roots, path) || allowed(path)) return undefined;

    return { path, anchor: claimed.anchor };
};

/**
 * Whether the file a claim names exists, and — when it names an anchor too — whether that page
 * actually carries a heading answering to it. A citation of the paired repo resolves over THERE,
 * by its DIRECTORY name; the anchor half only ever applies to a page (`.md`) in THIS repo, since
 * that is the only tree a heading can be read out of here.
 */
const isReal = (
    claim: Claim,
    own: Set<string>,
    peer: Set<string> | undefined,
    anchorsOf: (ownPath: string) => Set<string> | undefined
): boolean => {
    if (claim.path.startsWith(`${PEER_DIRECTORY}/`))
        // No peer checkout (a bare clone, a worktree): the cross-repo half is skipped, not failed.
        return !peer || resolves(peer, claim.path.slice(PEER_DIRECTORY.length + 1));

    if (!resolves(own, claim.path)) return false;
    if (!claim.anchor) return true;

    const slugs = anchorsOf(claim.path);
    /**
     * Not a page this repo tracks the heading text of (a non-`.md` file, or one `resolves` only
     * matched by a spelling other than a bare `.md` file) — the anchor claim goes unchecked, the
     * same way a peer-repo path already does above.
     */
    return !slugs || slugs.has(claim.anchor);
};

/**
 * The `[text](page.md#anchor)` and `[text](#anchor)` links of one page whose anchor no heading of
 * the target page answers to. `docs:build` checks the page of a link, never its anchor, so a
 * renamed heading otherwise leaves a link that opens the right page at the top.
 */
const brokenLinkAnchors = (
    page: string,
    markdown: string,
    anchorsOf: (ownPath: string) => Set<string> | undefined
): string[] => {
    const broken: string[] = [];
    let inFence = false;

    for (const line of markdown.split('\n')) {
        if (/^\s*(?:```|~~~)/.test(line)) inFence = !inFence;
        if (inFence || line.includes(IGNORE_LINE)) continue;

        for (const [, target, anchor] of line.matchAll(/\]\(([^)#\s]*)#([^)\s]+)\)/g)) {
            // Only a link to a page this repo tracks: another site or a non-`.md` file is skipped.
            if (/^[a-z]+:/.test(target) || (target && !target.endsWith('.md'))) continue;

            const resolved = target ? path.posix.join(path.posix.dirname(page), target) : page;
            const slugs = anchorsOf(resolved);
            if (slugs && !slugs.has(decodeURIComponent(anchor))) broken.push(`${target}#${anchor}`);
        }
    }

    return broken;
};

/**
 * Every tail one of THESE pages answers to, mapped back to its actual path — the same suffix idea
 * as {@link trackedTargets}, so an anchor lookup can go straight from a claim's spelling to the
 * page whose headings settle it.
 *
 * Scoped to the pages this sweep already reads (`docs/**\/*.md`), not every `.md` file the repo
 * tracks — `.2brain/llm-wiki/<source path>.md` mirrors every SOURCE file under its own path plus
 * `.md`, so a repo-wide glob here would resolve `notes/repository.ts#moveFrom`'s anchor
 * against that unrelated generated summary instead of skipping it as the non-page it cites.
 */
const anchorPageFor = (pages: string[]): Map<string, string> => {
    const byTail = new Map<string, string>();

    for (const page of pages) {
        const segments = page.split('/');
        for (let index = 0; index < segments.length; index += 1)
            byTail.set(segments.slice(index).join('/'), page);
    }

    return byTail;
};

/**
 * Script names in a `package.json`, or none when the file is absent (a bare clone has no peer).
 */
const scriptNamesIn = (directory: string): string[] => {
    const file = path.join(directory, 'package.json');
    if (!existsSync(file)) return [];
    // Every `package.json` here declares a `scripts` map.
    const json = JSON.parse(readFileSync(file, 'utf8')) as { scripts: Record<string, unknown> };
    return Object.keys(json.scripts);
};

/**
 * `npm run` claims no script answers to, in this repo or the paired frontend. Skipped without a
 * peer checkout: the docs cite both, so a missing half would flag the peer's commands.
 */
const deadScriptFindings = (pages: string[], peerRoot: string): Finding[] => {
    const peerScripts = scriptNamesIn(peerRoot);
    if (peerScripts.length === 0) return [];

    const known = new Set([...scriptNamesIn(ROOT), ...peerScripts]);
    const read = pages.map((page) => ({
        path: page,
        text: readFileSync(path.join(ROOT, page), 'utf8')
    }));
    return missingScripts(read, known).map(({ page, problem }) => ({ page, token: problem }));
};

/** Runs every check and returns the process exit code. */
const run = (): number => {
    const aliases = readAliases();
    const own = trackedTargets(ROOT);
    /* The tracked roots, plus the generated ones git never sees. */
    const roots = new Set([...own.roots, ...ALLOWED.map((entry) => entry.prefix.split('/', 1)[0])]);
    const peerRoot = resolveFrontendPath();
    // Absent in a bare checkout or a worktree; the cross-repo half is skipped rather than fatal.
    const peerTargets = existsSync(path.join(peerRoot, '.git'))
        ? trackedTargets(peerRoot).targets
        : undefined;

    const pages = execFileSync('git', ['ls-files', 'docs'], {
        cwd: ROOT,
        encoding: 'utf8',
        env: gitEnvironment()
    })
        .split('\n')
        .filter((file) => file.endsWith('.md'));

    const anchorPages = anchorPageFor(pages);
    /**
     * One read per cited page, not per citation — a heavily-linked page (the glossary, the module
     * index) would otherwise reparse its own headings dozens of times over one sweep.
     */
    const slugsCache = new Map<string, Set<string>>();
    const anchorsOf = (ownPath: string): Set<string> | undefined => {
        const page = anchorPages.get(ownPath) ?? anchorPages.get(`${ownPath}.md`);
        if (!page) return undefined;

        if (!slugsCache.has(page))
            slugsCache.set(page, headingSlugs(readFileSync(path.join(ROOT, page), 'utf8')));
        return slugsCache.get(page);
    };

    const findings: Finding[] = [];
    let references = 0;

    const context = { aliases, roots, own: own.targets, peer: peerTargets, anchorsOf };

    for (const page of pages) {
        const text = readFileSync(path.join(ROOT, page), 'utf8');
        const scan = scanPage(text, context);

        references += scan.tokens.length;
        for (const token of scan.findings) findings.push({ page, token });
        for (const token of brokenLinkAnchors(page, text, anchorsOf))
            findings.push({ page, token: `link ${token}` });
    }

    /**
     * Citations written in code, contract YAML and `.env-example`: a page that moved or a heading
     * that was renamed leaves them pointing at nothing, and no build opens them.
     */
    const tracked = execFileSync('git', ['ls-files'], {
        cwd: ROOT,
        encoding: 'utf8',
        env: gitEnvironment()
    })
        .split('\n')
        .filter(Boolean);
    for (const citation of deadCodeCitations(ROOT, tracked))
        findings.push({ page: 'outside docs/', token: citation });
    for (const tag of anchorlessSeeTags(ROOT, tracked))
        findings.push({ page: 'outside docs/', token: `@see without an #anchor: ${tag}` });

    findings.push(...deadScriptFindings(pages, peerRoot));

    // The audit skills and registries cite source paths too; a tier without a module must not cite it.
    const auditFiles = tracked
        .filter((file) => file.startsWith('scripts/audit/') && /\.(?:md|ya?ml)$/.test(file))
        .filter((file) => existsSync(path.join(ROOT, file)))
        .map((file) => ({ path: file, text: readFileSync(path.join(ROOT, file), 'utf8') }));
    const audit = deadAuditCitations(auditFiles, {
        aliases,
        roots,
        own: own.targets,
        peer: peerTargets,
        peerDirectory: PEER_DIRECTORY
    });
    for (const dead of audit.dead) findings.push({ page: 'scripts/audit/', token: dead });

    const sources = pages.map((page) => ({
        path: page,
        text: readFileSync(path.join(ROOT, page), 'utf8')
    }));
    for (const { page, problem } of missingFrontMatter(sources))
        findings.push({ page, token: problem });

    if (
        pages.length < MIN_PAGES ||
        references < MIN_REFERENCES ||
        belowAuditFloor(auditFiles.length, audit.citations)
    ) {
        console.error(
            `[docs-references] Swept ${pages.length} pages and ${references} references, ` +
                `${auditFiles.length} audit files and ${audit.citations} audit citations — below ` +
                `the floor of ${MIN_PAGES}/${MIN_REFERENCES} and ${AUDIT_FLOORS}.\n` +
                '               A sweep reading nothing reports a clean tree forever. Fix the ' +
                'sweep, do not lower the floor.'
        );
        return 1;
    }

    if (findings.length === 0) {
        console.log(
            `[docs-references] ${pages.length} pages, ${references} references, all resolved.`
        );
        return 0;
    }

    console.error(
        `[docs-references] ${pages.length} pages, ${references} references, ` +
            `${findings.length} matching no file:\n`
    );
    let current = '';
    for (const { page, token } of findings) {
        if (page !== current) {
            console.error(`  ${page}`);
            current = page;
        }
        console.error(`      ${token}`);
    }
    console.error('\n               Correct the claim, or add it to ALLOWED with a reason.');

    return 1;
};

process.exitCode = run();
