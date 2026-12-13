/**
 * The text of `shared/authorization-keys.generated.yaml`, assembled from the root residual file
 * plus one fragment per module. Pure, so a test can run it over a scratch tree; the script that
 * writes the file is `./authorization-bundle`.
 *
 * Spliced: as TEXT, not through the YAML AST as `asyncapi-bundles.ts` does for channel maps.
 *          Every entry is a flat, self-contained list item with no cross-fragment reference, so
 *          a structural merge buys nothing and risks the stringifier re-wrapping a description or
 *          re-quoting a scalar. A splice keeps every authored byte, which matters here because
 *          the PHP twin reads the file too.
 *
 * @see docs/build/contract-fragmentation.md#the-seven-bundles
 * @see docs/understand/authorization.md#where-it-lives
 */

import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { orderSections } from './section-order';
import { modulesWith } from '../modules-on-disk';
import { readAuthorizationFragment } from './fragments';

/** Where the root file's `rules:` section goes — a YAML comment, so the file still parses as one document with no `rules` field of its own. */
const RULES_MARKER = '# %AUTHORIZATION_RULES%';

/** Where the root file's `sets:` section goes; same reasoning as {@link RULES_MARKER}. */
const SETS_MARKER = '# %AUTHORIZATION_SETS%';

/** Where the modules' own verbs go: right after the root file's last `actions:` item. */
const ACTIONS_MARKER = '# %AUTHORIZATION_ACTIONS%';

/** The heading line that separates a fragment's rules from its sets. */
const SETS_HEADING = /^sets:\r?\n/m;

/** A fragment's optional `actions:` block: its heading to the line before `rules:`. */
const ACTIONS_BLOCK = /^actions:\r?\n([\s\S]*?)(?=^rules:)/m;

/** One `    - verb` list item, and nothing else on the line. */
const ACTION_ITEM = /^\s*-\s+(\S+)\s*$/;

/** What {@link assembleAuthorizationKeys} reads: the root file, the kernel fragment and the modules folder. */
export interface AuthorizationSources {
    /** The root residual file: everything no module owns — preamble, `version`, `actions`, `implies`, `scopes`, the closing note. */
    rootFile: string;
    /** The app-level rules and sets — `read:Translation`, `update:Translation` — that belong to the kernel, not to one module. */
    kernelFile: string;
    /** A `src/modules` directory (the real one, or a test's scratch tree). */
    modulesRoot: string;
    /** The historical section order; a preference, not a registry — see `./section-order`. */
    preferred: readonly string[];
}

/** What one fragment contributes, as authored text. */
interface FragmentBlocks {
    /** Its own verbs, each as a `verb → comment lines + list item` entry. */
    actions: Map<string, string>;
    /** Its `rules:` list, heading stripped. */
    rules: string;
    /** Its `sets:` list, heading stripped. */
    sets: string;
}

/**
 * Cut an `actions:` block into one entry per verb: the comment lines above a list item stay with it.
 * @param file - the fragment, for the message
 * @param text - the block's lines, without its `actions:` heading
 * @param declared - the verbs the YAML parser read from the same block
 * @throws {Error} when a line is neither a comment, a blank nor a `- verb` item, a comment has no
 * verb under it, or the items are not the verbs the parser read
 */
const actionEntries = (file: string, text: string, declared: readonly string[]) => {
    const entries = new Map<string, string>();
    let comments: string[] = [];
    for (const line of text.split(/\r?\n/)) {
        const verb = ACTION_ITEM.exec(line)?.[1];
        if (verb !== undefined) {
            entries.set(verb, [...comments, line].join('\n'));
            comments = [];
        } else if (line.trimStart().startsWith('#')) comments.push(line);
        else if (line.trim() !== '')
            throw new Error(
                `[authorization] ${file}: \`actions:\` takes one \`- verb\` item per line, with its reason as a comment above — found \`${line.trim()}\``
            );
    }
    if (comments.length > 0 || [...entries.keys()].join(',') !== declared.join(','))
        throw new Error(
            `[authorization] ${file}: \`actions:\` takes \`- verb\` items, each reason a comment above its verb`
        );
    return entries;
};

/**
 * The raw text a fragment contributes: its `actions:`, its `rules:` list and its `sets:` list,
 * each with its own heading stripped — what gets spliced under the bundle's single `actions:`,
 * `rules:` and `sets:` lines.
 * Also the fail-closed check the "never outlive its module" guarantee leans on: a fragment whose
 * own rule or set names a DIFFERENT module than the folder it lives in is a typo the bundle
 * refuses to launder.
 * @param file - the fragment's path
 * @param section - the module name, or `core` for the app-level fragment
 * @throws Error if the fragment is missing, malformed, or misattributes one of its own entries
 */
const fragmentBlocks = (file: string, section: string): FragmentBlocks => {
    if (!existsSync(file)) throw new Error(`[authorization] missing fragment: ${file}`);

    const raw = readFileSync(file, 'utf8');
    const parsed = readAuthorizationFragment(file);
    const misattributed = [...parsed.rules, ...parsed.sets].filter(
        (entry) => entry.module !== section
    );
    if (misattributed.length > 0)
        throw new Error(
            `[authorization] ${file}: every rule and set must declare module: ${section} — found ` +
                misattributed.map((entry) => entry.module).join(', ')
        );

    const actions = actionEntries(file, ACTIONS_BLOCK.exec(raw)?.[1] ?? '', parsed.actions);
    const [rulesPart, setsPart = ''] = raw
        .replace(ACTIONS_BLOCK, '')
        .replace(/^rules:\r?\n/, '')
        .split(SETS_HEADING);
    return { actions, rules: rulesPart.replace(/\n+$/, ''), sets: setsPart.replace(/\n+$/, '') };
};

/**
 * Join every fragment's verbs, in section order. A verb two fragments both declare is kept once
 * when they say the same thing, and refused when they say two different things.
 * @param blocks - each fragment's blocks, with the file they came from
 * @throws {Error} naming both files when one verb has two different reasons
 */
const joinActions = (blocks: readonly { file: string; actions: Map<string, string> }[]): string => {
    const joined = new Map<string, { file: string; text: string }>();
    for (const { file, actions } of blocks)
        for (const [verb, text] of actions) {
            const first = joined.get(verb);
            if (first === undefined) joined.set(verb, { file, text });
            else if (first.text !== text)
                throw new Error(
                    `[authorization] \`${verb}\` is declared with different reasons in ${first.file} and ${file}`
                );
        }
    return [...joined.values()].map((entry) => entry.text).join('\n');
};

/**
 * Assemble the bundle from the root file plus every fragment that exists, in `preferred` order, extras appended.
 * A module deleted from the tree drops out with its own fragment — nothing lists it by hand.
 * @param sources - the root file, the kernel fragment, the modules folder and the section order
 * @throws {Error} when the root file lacks a marker the assembly splices at, or a fragment is malformed
 */
export const assembleAuthorizationKeys = ({
    rootFile,
    kernelFile,
    modulesRoot,
    preferred
}: AuthorizationSources): string => {
    const root = readFileSync(rootFile, 'utf8');
    for (const marker of [ACTIONS_MARKER, RULES_MARKER, SETS_MARKER])
        if (!root.includes(marker))
            throw new Error(`[authorization] ${rootFile} is missing the ${marker} marker`);
    const [beforeActions, afterActions] = root.split(ACTIONS_MARKER);
    const [beforeRules, afterRules] = afterActions.split(RULES_MARKER);
    const [betweenText, afterSets] = afterRules.split(SETS_MARKER);

    const sections = orderSections(preferred, [
        ...modulesWith(modulesRoot, 'authorization.yaml'),
        'core'
    ]);
    const blocks = sections.map((section) => {
        const file =
            section === 'core' ? kernelFile : path.join(modulesRoot, section, 'authorization.yaml');
        return { file, ...fragmentBlocks(file, section) };
    });
    const actions = joinActions(blocks);
    const rules = blocks.map((block) => block.rules).join('\n\n');
    const sets = blocks
        .map((block) => block.sets)
        .filter((block) => block !== '')
        .join('\n\n');

    return (
        `${beforeActions.replace(/\n+$/, '')}\n${actions === '' ? '' : `${actions}\n`}` +
        `${beforeRules.replace(/^\n+/, '\n').replace(/\n+$/, '')}\nrules:\n${rules}\n` +
        `${betweenText.replace(/^\n+/, '\n').replace(/\n+$/, '')}\nsets:\n${sets}\n` +
        afterSets.replace(/^\n+/, '\n')
    );
};
