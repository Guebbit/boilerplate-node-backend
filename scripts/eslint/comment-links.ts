/**
 * @module
 * Two comment-hygiene checks, over every comment in a file.
 *
 * `stale`:   a comment citing a `.ts`/`.tsx` file is checked against the files that exist, as
 *            `scripts/docs/check-references.ts` does for `docs/*.md` (shared machinery in
 *            `scripts/docs/repo-references.ts`). A `<placeholder>` segment
 *            (`src/modules/<name>/module.ts`, `--mutate '<path>.ts:10-40'`) says "this part
 *            varies" and is skipped, not flagged.
 * `private`: a comment naming a file under `.work/`, or an all-capitals `<NAME>.md` git does
 *            not track. Such a note is deleted when its change lands, so the reference dangles.
 * Exempt:    external URLs. A link to a `.ts` file elsewhere is what the third-party-code rule
 *            asks for, and this repo cannot control whether it rots.
 * Unchecked: any other `.md` name, and a plan named without its extension (`OFFLINE_PAYMENTS_3`):
 *            a pattern that wide would refuse prose.
 * Untyped:   comments are not in the AST, so this walks the token stream.
 */

import { existsSync } from 'node:fs';
import path from 'node:path';
import { ESLintUtils } from '@typescript-eslint/utils';
import {
    allowed as allowedPathPrefix,
    trackedTargets,
    resolves,
    claimsAPath
} from '../../scripts/docs/repo-references';
import { REPO_ROOT as ROOT } from '../modules-on-disk';

/** Anything that looks like a URL. Blanked before scanning, so their paths are never matched. */
const URL_LIKE = /\w+:\/\/\S+|\bwww\.\S+/g;

/**
 * One path segment of a `.ts`/`.tsx` reference: an ordinary word, or a `<placeholder>` standing in
 * for whatever varies — a module name, the paired repo, an example filename. Built into the
 * reference regex itself (rather than filtered out afterwards) so `src/modules/<name>/module.ts`
 * is captured and skipped WHOLE, instead of leaving a dangling `/module.ts` behind once `<name>`
 * is thrown away.
 */
const TS_SEGMENT = String.raw`(?:[\w.-]+|<[\w-]+>)`;

/** A `.ts`/`.tsx` filename, with whatever path (real or `<placeholder>`) it was given. */
const TS_REFERENCE = new RegExp(String.raw`(?:${TS_SEGMENT}/)*${TS_SEGMENT}\.tsx?\b`, 'g');

/**
 * A reference to a private note: a file under `.work/` (the folder alone dangles from nothing),
 * or an all-capitals markdown name, which {@link targets} then has to vouch for.
 */
const NOTE_REFERENCE = /\.work\/[\w./<>-]*[\w>]|(?<![\w-])[A-Z][A-Z0-9_-]*\.md\b/g;

/**
 * The repo's tracked files, read once per lint run (not per file) — `git ls-files` is cheap once,
 * wasteful asked thousands of times over.
 */
let targetsCache: { targets: Set<string>; roots: Set<string> } | undefined;

/** Reads {@link targetsCache}, populating it from `trackedTargets` on the first call. */
const targets = (): { targets: Set<string>; roots: Set<string> } =>
    (targetsCache ??= trackedTargets(ROOT));

/**
 * Whether a `.ts`/`.tsx` reference resolves — a `<placeholder>` is skipped outright (the author
 * said this part varies), a `./`/`../` one is resolved against the FILE THE COMMENT LIVES IN
 * (unlike a doc page, we know exactly where that is), and everything else is checked the way
 * `check-references.ts` checks a doc's citation: by suffix, against every file git tracks, minus
 * the same `ALLOWED` gitignored-but-real exceptions (a generated client, an asyncapi type file).
 */
const resolvesTsReference = (reference: string, filename: string): boolean => {
    if (reference.includes('<')) return true;

    if (reference.startsWith('./') || reference.startsWith('../'))
        return existsSync(path.resolve(path.dirname(filename), reference));

    const { targets: own, roots } = targets();
    return (
        !claimsAPath(roots, reference) || allowedPathPrefix(reference) || resolves(own, reference)
    );
};

/** `RuleCreator`'s first type parameter: this rule takes no options. */
type Options = [];

/** The two messages: a `.ts` file that is gone, and a private note. */
type MessageIds = 'stale' | 'private';

/** Flags a comment that names a `.ts` file git does not track, or a private note. */
export const commentLinks = ESLintUtils.RuleCreator.withoutDocs<Options, MessageIds>({
    meta: {
        type: 'problem',
        docs: {
            description:
                'Comments may only reference a file git tracks: no lost .ts, no private note'
        },
        schema: [],
        messages: {
            stale:
                '`{{reference}}` does not exist. A renamed or removed file leaves this comment ' +
                'pointing at nothing — fix the reference, or wrap the varying part in ' +
                '`<angle-brackets>` if it names a placeholder rather than a real file.',
            private:
                '`{{reference}}` is a private note: it is not tracked and is deleted when its ' +
                'change lands, so this comment dangles. Keep the reason, drop the name.'
        },
        defaultOptions: []
    },
    create(context) {
        return {
            Program() {
                for (const comment of context.sourceCode.getAllComments()) {
                    const text = comment.value.replaceAll(URL_LIKE, ' ');

                    for (const match of text.matchAll(TS_REFERENCE)) {
                        if (resolvesTsReference(match[0], context.filename)) continue;
                        context.report({
                            loc: comment.loc,
                            messageId: 'stale',
                            data: { reference: match[0] }
                        });
                    }

                    for (const match of text.matchAll(NOTE_REFERENCE)) {
                        // A `.work/` path never resolves: nothing under that folder is tracked.
                        if (resolves(targets().targets, match[0])) continue;
                        context.report({
                            loc: comment.loc,
                            messageId: 'private',
                            data: { reference: match[0] }
                        });
                    }
                }
            }
        };
    }
});
