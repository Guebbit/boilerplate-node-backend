/**
 * @module
 * The root OpenAPI document, completed from what the modules ship — the half of "adding a module
 * edits nothing outside its folder" that the contract needed.
 *
 * `shared/contracts/openapi.root.yaml` keeps only the paths no module owns. Every module path is
 * collected here, alphabetically: membership is what the module fragments
 * declare on disk, so the root never lists them. A module's sign-in schemes are copied the same way.
 *
 * Pure: takes the root's text and what each fragment declares, returns the text to bundle. The
 * caller owns the disk.
 *
 * @see docs/build/module-lifecycle.md#_3-·-the-fragments
 */

import {
    isMap,
    isScalar,
    isSeq,
    parseDocument,
    type Document,
    type YAMLMap,
    type YAMLSeq
} from 'yaml';
import { modulesWith } from '../modules-on-disk';
import { readFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { parse as parseYaml } from 'yaml';
import { tierOfTags } from '../docs/module-descriptor';
import { readModuleFragment, TAG_FAMILY_OF_TIER, type DeclaredTag } from './fragments';

/** What one module's `openapi.yaml` declares that the root has to know about. */
export interface ModuleFragment {
    /** The module folder name. */
    section: string;
    /** Every path the fragment declares, in the order it declares them. */
    paths: readonly string[];
    /** Every tag its operations use. */
    tags: readonly string[];
    /** The tags the fragment declares itself, with their description: the module's own say on what each is. */
    declaredTags?: readonly DeclaredTag[];
    /** The module's tier (`module.yaml`'s `tier:` tag): the family of any of its tags that names none. */
    tier?: string;
    /** The sign-in schemes the fragment declares, by name. */
    securitySchemes?: Readonly<Record<string, unknown>>;
}

/** JSON Pointer escaping: `~` then `/`, in that order. */
const encodePointer = (segment: string): string =>
    segment.replaceAll('~', '~0').replaceAll('/', '~1');

/** The `$ref` the root uses for one module path. */
export const pathRefFor = (section: string, urlPath: string): string =>
    `../../src/modules/${section}/openapi.yaml#/paths/${encodePointer(urlPath)}`;

/**
 * Appends a `$ref` entry for every fragment path, in section order, after the root's own paths.
 *
 * @throws Error if a path is claimed twice: by two modules, or by a module and the root
 */
const appendModulePaths = (
    document: Document,
    paths: YAMLMap,
    fragments: readonly ModuleFragment[]
): void => {
    // Who holds each URL so far: `the root` for what it declares itself, else a module folder.
    const owners = new Map<string, string>();
    for (const pair of paths.items)
        if (isScalar(pair.key)) owners.set(String(pair.key.value), 'the root');

    for (const { section, paths: urls } of fragments)
        for (const url of urls) {
            const owner = owners.get(url);
            if (owner !== undefined)
                throw new Error(
                    `[openapi] path ${url} is claimed by ${owner} and by module ${section}: one owner per path.`
                );
            owners.set(url, `module ${section}`);
            paths.set(url, document.createNode({ $ref: pathRefFor(section, url) }));
        }
};

/**
 * Copies every fragment's `components.securitySchemes` into the root's, in section order.
 *
 * @throws Error if a name is declared twice: by two modules, or by a module and the root
 */
const appendModuleSchemes = (document: Document, fragments: readonly ModuleFragment[]): void => {
    const owners = new Map<string, string>();
    // `yaml` node API: `getIn` walks to one entry by its path, `isMap` guards a mapping node.
    const declared = document.getIn(['components', 'securitySchemes']);
    if (isMap(declared))
        for (const pair of declared.items)
            if (isScalar(pair.key)) owners.set(String(pair.key.value), 'the root');

    for (const { section, securitySchemes } of fragments)
        for (const [name, scheme] of Object.entries(securitySchemes ?? {})) {
            const owner = owners.get(name);
            if (owner !== undefined)
                throw new Error(
                    `[openapi] security scheme ${name} is declared by ${owner} and by module ${section}: one owner per scheme.`
                );
            owners.set(name, `module ${section}`);
            // `setIn` creates the maps on the way when the root has none.
            document.setIn(['components', 'securitySchemes', name], document.createNode(scheme));
        }
};

/**
 * Declares every tag a fragment uses that the root does not already list: with the fragment's own
 * description when it declares the tag, as a bare `{ name }` when it only uses it. The first
 * fragment (in section order) to declare a name wins; a later one repeating it is ignored.
 */
const appendMissingTags = (document: Document, fragments: readonly ModuleFragment[]): void => {
    const tags = document.get('tags');
    const declared = new Set<string>();
    if (isSeq(tags))
        for (const item of tags.items) {
            // `yaml` node API: `isMap` guards a mapping node, `.get(key)` reads one entry's value.
            const name = isMap(item) ? item.get('name') : undefined;
            if (typeof name === 'string') declared.add(name);
        }

    const described = new Map<string, DeclaredTag>();
    for (const tag of fragments.flatMap(({ declaredTags }) => declaredTags ?? []))
        if (!described.has(tag.name)) described.set(tag.name, tag);

    const used = fragments.flatMap(({ tags: names }) => names);
    const wanted = [...new Set([...described.keys(), ...used])].filter(
        (name) => !declared.has(name)
    );
    for (const name of wanted)
        document.addIn(['tags'], document.createNode(described.get(name) ?? { name }));
};

/** The family of a tag that neither names one nor belongs to a module with a known tier. */
const FALLBACK_FAMILY = 'Other';

/**
 * Which family each tag is listed under: the module that DECLARES a tag decides (the first one to
 * do so), else the first module whose operations use it. A borrowed tag therefore never lands in
 * two groups.
 */
const familyOfEachTag = (fragments: readonly ModuleFragment[]): Map<string, string> => {
    const families = new Map<string, string>();
    const fallbackOf = (fragment: ModuleFragment): string =>
        TAG_FAMILY_OF_TIER[fragment.tier ?? ''] ?? FALLBACK_FAMILY;
    for (const fragment of fragments)
        for (const tag of fragment.declaredTags ?? [])
            if (!families.has(tag.name))
                families.set(tag.name, tag['x-family'] ?? fallbackOf(fragment));
    for (const fragment of fragments)
        for (const name of fragment.tags)
            if (!families.has(name)) families.set(name, fallbackOf(fragment));

    return families;
};

/**
 * Lists every tag in exactly one `x-tagGroups` family, so a docs renderer (Redoc, Scalar) shows
 * families instead of one flat list. The root seeds the first group (`Core`, with `System`); the
 * rest are appended in the order their families are first met. A tag already in a group stays.
 * https://redocly.com/docs/api-reference-docs/specification-extensions/x-tag-groups
 */
const appendTagGroups = (document: Document, fragments: readonly ModuleFragment[]): void => {
    const existing = document.get('x-tagGroups');
    const groups = isSeq(existing)
        ? existing
        : (document.set('x-tagGroups', document.createNode([])), document.get('x-tagGroups'));
    if (!isSeq(groups)) return;

    const placed = new Set<string>();
    const tagsOf = new Map<string, YAMLSeq>();
    for (const group of groups.items) {
        if (!isMap(group)) continue;
        const name = group.get('name');
        const tags = group.get('tags');
        if (typeof name !== 'string' || !isSeq(tags)) continue;
        tagsOf.set(name, tags);
        for (const tag of tags.items) if (isScalar(tag)) placed.add(String(tag.value));
    }

    for (const [tag, family] of familyOfEachTag(fragments)) {
        if (placed.has(tag)) continue;
        let tags = tagsOf.get(family);
        if (!tags) {
            groups.add(document.createNode({ name: family, tags: [] }));
            const added = groups.items.at(-1);
            // The node was created with `tags: []` on the line above, so `tags` is a sequence.
            tags = isMap(added) ? (added.get('tags') as YAMLSeq) : undefined;
            if (!tags) continue;
            tagsOf.set(family, tags);
        }
        tags.add(document.createNode(tag));
    }
};

/**
 * The root document with every module path, sign-in scheme and tag added from the fragments.
 *
 * The root keeps only the paths it owns; module paths are appended after them, in section order.
 * Tags the root already lists keep their place. Comments are preserved (the document is edited,
 * not re-serialised from a plain object).
 *
 * @param rootText - `shared/contracts/openapi.root.yaml`, verbatim
 * @param fragments - every module fragment on disk, in the order they should be appended
 * @returns the YAML to hand to `redocly bundle`
 * @throws Error if the root has no `paths` map, or a path or a scheme has two owners
 */
export const assembleRoot = (rootText: string, fragments: readonly ModuleFragment[]): string => {
    /**
     * `yaml`'s Document API keeps comments, anchors and key order while we edit.
     * https://eemeli.org/yaml/#documents
     */
    const document = parseDocument(rootText);
    const paths = document.get('paths');
    if (!isMap(paths)) throw new Error('[openapi] the root document has no `paths` map.');

    appendModulePaths(document, paths, fragments);
    appendModuleSchemes(document, fragments);
    appendMissingTags(document, fragments);
    appendTagGroups(document, fragments);

    return document.toString({ lineWidth: 0, indent: 4 });
};

/** The tier a module's `module.yaml` tags name, when it has one. */
const tierOfModule = (modulesRoot: string, section: string): string | undefined => {
    const file = path.join(modulesRoot, section, 'module.yaml');
    if (!existsSync(file)) return undefined;
    // `yaml`'s loader; the `as` narrows its `any` to the one key read here.
    const tags = (parseYaml(readFileSync(file, 'utf8')) as { tags?: unknown } | null)?.tags;

    return Array.isArray(tags)
        ? tierOfTags(tags.filter((tag) => typeof tag === 'string'))
        : undefined;
};

/**
 * What every module under `modulesRoot` that ships an `openapi.yaml` declares, alphabetically.
 *
 * Discovery is the folder listing — the same rule the bundlers use everywhere else — so a module
 * folder is enough to be in the contract.
 *
 * @param modulesRoot - the `src/modules` directory (the real one, or a scratch tree)
 */
export const readModuleFragments = (modulesRoot: string): ModuleFragment[] =>
    modulesWith(modulesRoot, 'openapi.yaml').map((section) => {
        const parsed = readModuleFragment(modulesRoot, section);
        const operations = Object.values(parsed.paths ?? {}).flatMap((item) => Object.values(item));

        return {
            section,
            paths: Object.keys(parsed.paths ?? {}),
            tags: [...new Set(operations.flatMap((operation) => operation?.tags ?? []))],
            declaredTags: parsed.tags ?? [],
            tier: tierOfModule(modulesRoot, section),
            securitySchemes: parsed.components?.securitySchemes ?? {}
        };
    });
