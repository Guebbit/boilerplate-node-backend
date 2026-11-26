/**
 * @module
 * Dead `docs/…` links cited OUTSIDE `docs/` — in source, tests, scripts, configs, root docs,
 * contract YAML and `.env-example` — resolved the way `check-references.ts` resolves a page's own citations.
 *
 * Checks:      the cited page is tracked, and a `#anchor` is a heading of that page.
 * Does not:    judge wording, coverage or how many citations exist.
 * Skips:       a URL, a `../`-relative path, a peer repo's `<dir>/docs/…` (the lookbehind) and a page
 *              the `ALLOWED` list of `repo-references.ts` names (one a tier branch does not carry).
 */

import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { slugify } from '@mdit-vue/shared';
import { allowed } from './repo-references';

/**
 * A page's heading slugs, VitePress's own way: its `slugify` (`@mdit-vue/shared`) over the
 * heading's plain text, a repeated heading de-duplicated with `-1`/`-2` as markdown-it-anchor
 * does, plus any explicit `{#custom-id}` a heading carries.
 * https://github.com/mdit-vue/mdit-vue/tree/main/packages/shared
 *
 * @param markdown - the page's source text
 * @returns every anchor a link to the page may use
 */
export const headingSlugs = (markdown: string): Set<string> => {
    const slugs = new Set<string>();
    let inFence = false;

    for (const line of markdown.split('\n')) {
        // A `#` line inside a fenced block is a code comment, not a heading.
        if (/^\s*(?:```|~~~)/.test(line)) inFence = !inFence;
        const heading = inFence ? undefined : /^#{1,6}\s+(\S.*)$/.exec(line)?.[1];
        if (!heading) continue;

        const explicit = /\{#([^}\s]+)\}\s*$/.exec(heading)?.[1];
        /**
         * The title VitePress slugs is the heading's text: link targets, code ticks and
         * emphasis marks are not part of it.
         */
        const text = heading
            .replace(/\{#[^}\s]+\}\s*$/, '')
            .replaceAll(/\[([^\]]*)\]\([^)]*\)/g, '$1')
            .replaceAll(/[*`]/g, '');
        const base = explicit ?? slugify(text);

        let slug = base;
        for (let n = 1; slugs.has(slug); n++) slug = `${base}-${n}`;
        slugs.add(slug);
    }

    return slugs;
};

/**
 * `docs/<path>.md` with an optional `#anchor`, not glued to a longer path or a URL. Starting at
 * the repo's own `docs/` is what leaves a peer repo's pages and `https://…/docs/…` alone.
 */
const CITATION = /(?<![\w/.:-])(?:\.\/)?(docs\/[\w./-]+\.md)(?:#([^\s"$'),;<>\]`{}]+))?/g;

/**
 * The first line a test file under `tests/` starts with when its `docs/…` strings are inputs to the docs checkers, not
 * citations. The file says so itself, so no list of paths lives in this script.
 */
const FIXTURE_MARKER = '// citation-fixture:';

/** Every tracked file that may cite a page: code, tests, configs, root docs, YAML, the env example. */
const isCitingFile = (file: string): boolean =>
    (['src/', 'scripts/', 'scenarios/', 'tests/', 'docker/', '.claude/'].some((p) =>
        file.startsWith(p)
    ) ||
        // README/INSTALL/CLAUDE/SECURITY.md, eslint/jest/knip configs, .dependency-cruiser.cjs
        /^[^/]+\.(?:md|[cm]?[jt]s)$/.test(file) ||
        /\.ya?ml$/.test(file) ||
        ['.env-example', '.gitignore', '.gitattributes'].includes(file)) &&
    !file.startsWith('docs/') &&
    !file.startsWith('.2brain/');

/**
 * The text of a file that may cite a page, or undefined when it is not one or marks itself a fixture.
 *
 * @param root - repository root the file name is relative to
 * @param file - a tracked file, relative to `root`
 */
const citingText = (root: string, file: string): string | undefined => {
    // `git ls-files` still lists a file deleted from the tree but not yet committed.
    if (!isCitingFile(file) || !existsSync(path.join(root, file))) return undefined;
    const text = readFileSync(path.join(root, file), 'utf8');
    // Only a test file may opt out: a marker in `src/` is a comment, and its citations still count.
    return file.startsWith('tests/') && text.startsWith(FIXTURE_MARKER) ? undefined : text;
};

/**
 * Every `docs/…` citation in the tracked non-docs files of `root` that points at nothing.
 *
 * @param root - repository root the file names are relative to
 * @param files - every file git tracks, relative to `root`
 * @returns one `file: citation` line per dead link, in file order
 */
export const deadCodeCitations = (root: string, files: string[]): string[] => {
    // A page deleted from the tree but still in the index is no target: a citation of it is dead.
    const pages = new Set(
        files.filter(
            (file) =>
                file.startsWith('docs/') &&
                file.endsWith('.md') &&
                existsSync(path.join(root, file))
        )
    );
    // One parse per cited page, however many files cite it.
    const slugsCache = new Map<string, Set<string>>();
    const slugsOf = (page: string): Set<string> => {
        if (!slugsCache.has(page))
            slugsCache.set(page, headingSlugs(readFileSync(path.join(root, page), 'utf8')));
        return slugsCache.get(page) ?? new Set();
    };

    const dead: string[] = [];
    for (const file of files) {
        const text = citingText(root, file);
        if (text === undefined) continue;
        for (const [, page, cited = ''] of text.matchAll(CITATION)) {
            // Sentence punctuation after the anchor is not part of it.
            const anchor = cited.replace(/[.:!?]+$/, '');
            const known =
                pages.has(page) && (!anchor || slugsOf(page).has(decodeURIComponent(anchor)));
            if (!known && !allowed(page))
                dead.push(`${file}: ${anchor ? `${page}#${anchor}` : page}`);
        }
    }

    return dead;
};

/**
 * A docblock `@see` that names a page and no `#anchor`: on its own ` * ` line or inside a one-line
 * `/** … *\/`, with an optional `./`, and with sentence punctuation allowed after `.md`.
 */
const ANCHORLESS_SEE = /(?:^\s*\*|\/\*\*)\s*@see\s+(?:\.\/)?(docs\/[\w./-]+?\.md)(?![\w/#-])/;

/**
 * Every docblock `@see docs/<page>.md` with no `#anchor`: the link opens the page at its top and
 * says nothing about which section answers the declaration. JS and TS only, since YAML and
 * `.env-example` keep the prose `# See:` form.
 *
 * @param root - repository root the file names are relative to
 * @param files - every file git tracks, relative to `root`
 * @returns one `file:line: page` entry per anchorless tag, in file order
 */
export const anchorlessSeeTags = (root: string, files: string[]): string[] =>
    files
        .filter((file) => /\.[cm]?[jt]s$/.test(file))
        .flatMap((file) =>
            (citingText(root, file) ?? '').split('\n').flatMap((line, index) => {
                const page = ANCHORLESS_SEE.exec(line)?.[1];
                return page ? [`${file}:${String(index + 1)}: ${page}`] : [];
            })
        );
