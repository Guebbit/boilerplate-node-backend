/**
 * @module
 * The shared authorization files that name a removed module's permissions by hand:
 * `shared/rules/authorization-roles.root.yaml` and the modules' `authorization-roles.yaml` (a role
 * lists its permission sets) and `shared/cases/authorization.cases.yaml` (callers hold rules,
 * cases ask about subjects).
 *
 * The bundle (`shared/authorization-keys.generated.yaml`) drops a module's rules and sets on its own, because it is
 * assembled from the fragments that were deleted with the folder. The files edited here are edited
 * FROM the fragments, so they are read BEFORE the folders go: {@link readRemovedAuthorization}.
 *
 * Text edits, not a YAML round trip: these files are written by hand, and a re-stringify would
 * re-wrap their descriptions and drop their layout. The generated roles file is never edited here;
 * `npm run regenerate` rebuilds it.
 */

import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import type { RemovalNote } from './demo-remove-registry';
import { modulesWith } from '../modules-on-disk';
import { readAuthorizationFragment } from '../contracts/fragments';

/** What a set of removed modules declared: their rules and sets, and the CASL subjects only they used. */
export interface RemovedAuthorization {
    /** The id (`display:Order`) of every rule the removed modules' fragments declared. */
    rules: ReadonlySet<string>;
    /** The name of every permission set the removed modules' fragments declared. */
    sets: ReadonlySet<string>;
    /** Subjects no surviving fragment (or the core one) still declares. */
    subjects: ReadonlySet<string>;
}

/**
 * Read what the modules about to be removed declare, while their folders still exist.
 * @param names - the modules about to be removed
 */
export const readRemovedAuthorization = (
    repoRoot: string,
    names: readonly string[]
): RemovedAuthorization => {
    const modulesRoot = path.join(repoRoot, 'src', 'modules');
    const fragmentOf = (name: string): string => path.join(modulesRoot, name, 'authorization.yaml');
    const survivors = modulesWith(modulesRoot, 'authorization.yaml')
        .filter((name) => !names.includes(name))
        .flatMap((name) => readAuthorizationFragment(fragmentOf(name)).rules);
    const core = readAuthorizationFragment(
        path.join(repoRoot, 'shared', 'contracts', 'authorization-keys.core.yaml')
    ).rules;
    const removedFragments = names.map((name) => readAuthorizationFragment(fragmentOf(name)));
    const removed = removedFragments.flatMap((fragment) => fragment.rules);

    const stillUsed = new Set([...survivors, ...core].map((entry) => entry.subject));
    return {
        rules: new Set(removed.map((entry) => `${entry.action}:${entry.subject}`)),
        sets: new Set(removedFragments.flatMap((fragment) => fragment.sets.map((set) => set.name))),
        subjects: new Set(
            removed.map((entry) => entry.subject).filter((subject) => !stillUsed.has(subject))
        )
    };
};

/** A list item naming exactly one rule or set: `    - display:Order`, `    - OrderDisplay`. */
const NAME_LINE = /^\s*-\s+([\w.:-]+)\s*$/;

/**
 * Drop each removed set's list item, and the comment lines directly above it, from the roles root
 * file and from every surviving module's `authorization-roles.yaml` (a role such as `warehouse`
 * lists sets of other modules); a role left with no set at all keeps an explicit empty list so
 * the file still parses. A file that holds none of the removed sets is not written.
 * @param repoRoot - the checkout to edit
 * @param removed - what {@link readRemovedAuthorization} found
 * @returns one note per file that changed
 */
export const stripRoleGrants = (repoRoot: string, removed: RemovedAuthorization): RemovalNote[] => {
    const modulesRoot = path.join(repoRoot, 'src', 'modules');
    const files = [
        path.join('shared', 'rules', 'authorization-roles.root.yaml'),
        ...modulesWith(modulesRoot, 'authorization-roles.yaml').map((name) =>
            path.join('src', 'modules', name, 'authorization-roles.yaml')
        )
    ];
    return files.flatMap((relative) => {
        const before = readFileSync(path.join(repoRoot, relative), 'utf8');
        const lines: string[] = [];
        for (const line of before.split('\n')) {
            if (!removed.sets.has(NAME_LINE.exec(line)?.[1] ?? '')) {
                lines.push(line);
                continue;
            }
            // The note above a set is about that set: it goes too.
            // A blank line ends it, so a section comment stays.
            while (/^\s*#/.test(lines.at(-1) ?? '')) lines.pop();
        }

        const out = lines.map((line, index) => {
            const emptied = /^\s*sets:(?: &\w+)?\s*$/.exec(line);
            // Comments may sit between the heading and its first item; only a real line decides.
            const next = lines.slice(index + 1).find((each) => !/^\s*(?:#.*)?$/.test(each)) ?? '';
            return emptied && !NAME_LINE.test(next) ? line.replace(/\s*$/, ' []') : line;
        });
        const after = out.join('\n');
        if (after === before) return [];

        writeFileSync(path.join(repoRoot, relative), after);
        return [{ file: relative, detail: 'removed the removed modules’ grants' }];
    });
};

/** Every `- name:` case block, with the comment lines above it, as one chunk of text. */
const splitCases = (cases: string): string[] => cases.split(/\n(?=\s*(?:#[^\n]*\n\s*)*- name:)/);

/** Inline `permissions: [...]` lists in a chunk, as their raw inner text. */
const INLINE_PERMISSIONS = /permissions:\s*\[([^\]]*)\]/g;

/**
 * Prune one case chunk: `undefined` when the case is about a removed subject or was left holding
 * no key at all (a deny that would now pass for the wrong reason), else the chunk minus the
 * removed rules.
 */
const pruneCase = (chunk: string, removed: RemovedAuthorization): string | undefined => {
    const subject = /^\s*subject:\s*(\w+)/m.exec(chunk)?.[1];
    if (subject !== undefined && removed.subjects.has(subject)) return undefined;

    const lists = [...chunk.matchAll(INLINE_PERMISSIONS)].map((match) =>
        match[1]
            .split(',')
            .map((key) => key.trim())
            .filter(Boolean)
    );
    const emptied = lists.some(
        (all) => all.length > 0 && all.every((key) => removed.rules.has(key))
    );
    if (emptied) return undefined;

    return chunk.replaceAll(INLINE_PERMISSIONS, (_whole, inner: string) => {
        const kept = inner
            .split(',')
            .map((key) => key.trim())
            .filter((key) => key !== '' && !removed.rules.has(key));
        return `permissions: [${kept.join(', ')}]`;
    });
};

/**
 * Edit `shared/cases/authorization.cases.yaml`: drop every case about a removed subject, and every case whose caller held only removed rules.
 */
export const stripConformanceCases = (
    repoRoot: string,
    removed: RemovedAuthorization
): RemovalNote => {
    const file = path.join(repoRoot, 'shared', 'cases', 'authorization.cases.yaml');
    const content = readFileSync(file, 'utf8');
    const [head, cases] = content.split(/^cases:\n/m, 2);

    const casesKept = splitCases(cases)
        .map((chunk) => pruneCase(chunk, removed))
        .filter((chunk): chunk is string => chunk !== undefined)
        .join('\n');

    writeFileSync(file, `${head}cases:\n${casesKept}`);
    return {
        file: 'shared/cases/authorization.cases.yaml',
        detail: 'removed the removed modules’ cases'
    };
};
