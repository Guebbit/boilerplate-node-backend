/**
 * The realtime contracts, merged from one whole AsyncAPI document per section.
 *
 * Two bundles from one set of sources: `asyncapi.yaml` is every channel this service has,
 * `asyncapi.public.yaml` the half an API client can reach. The split is one `scope` field per
 * section, so the same document produces both and neither can describe a channel differently.
 * A server travels with the section that binds to it, which is why `servers` is merged like
 * `channels` rather than sitting in the root document.
 *
 * Deliberately NOT `asyncapi bundle`: that dereferences every `$ref`, which triples the document
 * and leaves `scripts/contracts/generate-asyncapi-types.ts` — which walks those refs to name its models — with
 * nothing to follow. This merge copies four maps and refuses on a collision.
 *
 * Merged through the YAML AST so each node keeps its authored quoting and scalar style.
 *
 * @see docs/build/contract-fragmentation-other-bundles.md#asyncapi-yaml-—-one-whole-document-per-section-merged
 */

import { readFileSync } from 'node:fs';
import path from 'node:path';
import { isMap, parseDocument, type Document } from 'yaml';
import { type ContractBundle } from './bundle-kinds';
import { orderSections } from './section-order';
import { sectionFragments, withSectionFragments } from './asyncapi-section-fragments';
import { REPO_ROOT, MODULES_ROOT, modulesWith } from '../modules-on-disk';

/**
 * Who a section's channels are for.
 *
 * `shared` means an API client can reach them — they go into both bundles, and the paired frontend
 * receives them. `backend` means the channel never leaves this service: the queues are the case,
 * and a frontend that held their payload types would carry a contract it can neither publish to nor
 * consume from.
 */
type AsyncScope = 'shared' | 'backend';

/**
 * The narrative order for modules that own a top-level `asyncapi.yaml` — a PUBLIC event catalogue
 * an API client can reach, as opposed to `asyncapi.internal.yaml`'s backend-only queue. A
 * preference, not a registry: membership is discovered from disk (`scripts/contracts/section-order.ts`).
 */
const MODULE_ASYNC_ORDER: readonly string[] = ['observability', 'webhooks'];

/** A module's name as the AsyncAPI bundle's section key — just a string, named for readability. */
type ModuleAsyncSection = string;

/** A fixed section, a module owning a public `asyncapi.yaml`, or `<module>-internal` for a module owning a queue nothing else may reach — all just names. */
type AsyncSectionName = string;

/** The suffix an internal-queue section's name carries — see {@link internalSections}. */
const INTERNAL_SUFFIX = '-internal';

/**
 * Which modules contribute a public section, in {@link MODULE_ASYNC_ORDER}'s order: every module
 * folder with a top-level `asyncapi.yaml` (never `.internal.yaml`), discovered from disk.
 */
const resolveModuleAsyncSections = (): readonly ModuleAsyncSection[] =>
    orderSections(MODULE_ASYNC_ORDER, modulesWith(MODULES_ROOT, 'asyncapi.yaml'));

/**
 * Every module with its own `asyncapi.internal.yaml` — a queue that module owns, discovered
 * rather than named by hand, so deleting a module (`webhooks`, `account`, today) or a future one
 * adding its own queue needs no change here. Sorted for a deterministic merge order.
 */
const internalSections = (): AsyncSectionName[] =>
    modulesWith(MODULES_ROOT, 'asyncapi.internal.yaml').map(
        (name): AsyncSectionName => `${name}${INTERNAL_SUFFIX}`
    );

/**
 * The section every outbox and in-process domain event is declared in: backend-only, so it is in
 * {@link ASYNC_SECTION_ORDER} and never in {@link SHARED_SECTIONS}. Its modules' own events merge in
 * as `asyncapi.domain-events.yaml` fragments (`./asyncapi-section-fragments`). Last, because its
 * schemas may reference the enums an earlier section declares, and the Zod emitter declares in order.
 */
const DOMAIN_EVENTS_SECTION = 'domain-events';

/** The order sections are merged in, and therefore the order they appear in the output. */
const ASYNC_SECTION_ORDER: readonly AsyncSectionName[] = [
    ...resolveModuleAsyncSections(),
    ...internalSections(),
    'workers',
    DOMAIN_EVENTS_SECTION
];

/**
 * Which sections an API client shares. Everything absent from here is backend-only.
 *
 * Derived, not hand-listed: a module's top-level `asyncapi.yaml` (as opposed to its
 * `asyncapi.internal.yaml`) is BY CONVENTION its public event catalogue — `GET /webhooks/events`
 * reads the registered modules' own fragments, not this bundle, so a consumer needs the generated payload
 * types the same way the SSE dashboard does. Every `-internal` section and `workers` never join
 * this set — a queue is internal plumbing, not a promise to anyone outside this service, whether
 * it happens to be owned by a module or by no domain at all.
 */
const SHARED_SECTIONS: ReadonlySet<AsyncSectionName> = new Set(resolveModuleAsyncSections());

/** The sections one bundle is built from, in merge order. */
const sectionsInScope = (scope: AsyncScope): readonly AsyncSectionName[] =>
    scope === 'backend'
        ? ASYNC_SECTION_ORDER
        : ASYNC_SECTION_ORDER.filter((section) => SHARED_SECTIONS.has(section));

/**
 * Where a section's document lives: the shared file for the domainless queues and the domain
 * events, a module's own
 * `asyncapi.internal.yaml` for a queue that module owns, or its `asyncapi.yaml` for everything
 * else — a module's public event catalogue, or `observability`'s one all-public section.
 */
const asyncSectionDocument = (section: AsyncSectionName): string => {
    if (section === 'workers')
        return path.join(REPO_ROOT, 'shared', 'contracts', 'asyncapi.workers.yaml');
    if (section === DOMAIN_EVENTS_SECTION)
        return path.join(REPO_ROOT, 'shared', 'contracts', 'asyncapi.domain-events.yaml');
    if (section.endsWith(INTERNAL_SUFFIX))
        return path.join(
            REPO_ROOT,
            'src',
            'modules',
            section.slice(0, -INTERNAL_SUFFIX.length),
            'asyncapi.internal.yaml'
        );
    return path.join(REPO_ROOT, 'src', 'modules', section, 'asyncapi.yaml');
};

/** Preamble: version, id, info, content type, tags. Holds no channel and no server. */
const ASYNC_ROOT_DOCUMENT = path.join(REPO_ROOT, 'shared', 'contracts', 'asyncapi.root.yaml');

/**
 * The five places a section contributes to, in the order the document declares them.
 *
 * The order is the output's key order, because the root holds none of these: every one is created
 * by the first section that has it, at the end of the document. `servers` first so a reader meets
 * the transports before the channels bound to them. `operations` is 3.0's addition — a channel
 * declares its message once, and the operations bound to it say `send` or `receive`.
 */
const MERGED_PATHS = [
    ['servers'],
    ['channels'],
    ['operations'],
    ['components', 'messages'],
    ['components', 'schemas']
] as const;

/** The module fragments a bundle carries: each present section's `asyncapi.<section>.yaml` files from other modules. */
const fragmentsFor = (sections: readonly AsyncSectionName[]): string[] =>
    sections.flatMap((section) => sectionFragments(section));

/** What a committed contract opens with, so the file says what it is and what produced it. */
const marker = (sections: readonly AsyncSectionName[]): string =>
    '# Code generated by `npm run contracts:bundle`. DO NOT EDIT.\n' +
    '# Sources: shared/contracts/asyncapi.root.yaml\n' +
    [...sections.map((section) => asyncSectionDocument(section)), ...fragmentsFor(sections)]
        .map((file) => `#          ${path.relative(REPO_ROOT, file)}\n`)
        .join('');

/** Parse a YAML file into a `yaml` Document, keeping source tokens so comments survive a rewrite. */
const read = (file: string): Document =>
    parseDocument(readFileSync(file, 'utf8'), { keepSourceTokens: true });

/**
 * Merge one section's map into the target, refusing to overwrite.
 *
 * The collision is the guard worth having: two sections claiming `observability.heartbeat`, two
 * modules declaring a `MetricsPayload` schema, or two declaring `sseLocal` with different urls,
 * would otherwise resolve to whichever was merged last — and the loser's channel would silently
 * vanish from a contract the paired frontend generates its client from. Named
 * `audit-actions.test.ts`-style, with both owners in the message.
 * @throws {Error} when two sections declare the same key
 */
const mergeInto = (
    target: Document,
    keyPath: readonly string[],
    section: string,
    source: unknown
): void => {
    // `yaml`'s `isMap`: type guard for a YAML mapping node (as opposed to a scalar or sequence).
    if (!isMap(source)) return;

    const existing = target.getIn(keyPath, true);
    if (!isMap(existing)) {
        target.setIn(keyPath, source);
        return;
    }

    for (const item of source.items) {
        const key = String(item.key);
        if (existing.has(key))
            throw new Error(
                `[asyncapi] two sections declare ${keyPath.join('.')}.${key} — the second is ` +
                    `\`${section}\`. A server, channel, message or schema belongs to exactly one ` +
                    `section, and a merge that overwrote one would drop it from the contract ` +
                    `silently.`
            );
        existing.items.push(item);
    }
};

/** Merge every merged path of one document into the target, section by section. */
const mergeDocument = (target: Document, section: string, source: Document): void => {
    for (const keyPath of MERGED_PATHS)
        mergeInto(target, keyPath, section, source.getIn(keyPath, true));
};

/** Bundles already built this run, by scope: the second request for one costs nothing. */
const compiled = new Map<AsyncScope, string>();

/**
 * Build one scope's bundle text (`full` or `public`) from the root document plus every section.
 *
 * @param scope - which bundle to assemble
 * @returns the bundle's YAML text
 */
const compile = (scope: AsyncScope): string => {
    const cached = compiled.get(scope);
    if (cached !== undefined) return cached;

    const document_ = read(ASYNC_ROOT_DOCUMENT);

    /**
     * The root file's own header explains where channels and servers come from — advice for whoever
     * edits it, and noise in a generated artefact that opens with `DO NOT EDIT`. Dropped here rather
     * than left unwritten in the source, because the explanation is worth more at the place it
     * applies. Section documents lose theirs for free: only their server/channel/message/schema
     * NODES are copied, and a file-level comment belongs to the document.
     *
     * Cleared off the first KEY, not off the document: `yaml` attaches a leading comment block to
     * whatever node follows it, and `doc.commentBefore` is only set when a document has no content
     * to hang it on. Setting that instead silently does nothing, which is how this was written the
     * first time.
     */
    const firstKey = isMap(document_.contents) ? document_.contents.items[0]?.key : undefined;
    if (firstKey && typeof firstKey === 'object')
        (firstKey as { commentBefore?: unknown }).commentBefore = undefined;

    const sections = sectionsInScope(scope);
    for (const section of sections) {
        // A section also carries the fragments other modules ship for it (webhook events, extra notices).
        const source = withSectionFragments(
            section,
            read(asyncSectionDocument(section)),
            mergeDocument
        );
        mergeDocument(document_, section, source);
    }

    /**
     * `lineWidth: 0` because a contract line that wraps at a column is a diff nobody asked for:
     * re-flowing prose on an unrelated edit is exactly the noise the bundle check in `npm run check:contracts` would
     * then report as staleness. `singleQuote` is for the schemas copied in from the REST contract
     * (`asyncapi-section-fragments.ts`), which carry no authored quoting: without it they come out
     * double-quoted, and the committed bundle must stay Prettier-clean.
     */
    const output =
        marker(sections) + document_.toString({ indent: 4, lineWidth: 0, singleQuote: true });
    compiled.set(scope, output);
    return output;
};

/** The whole contract, every channel this service has. Read by `gen:asyncapi` and the linter. */
export const asyncapiBundle: ContractBundle = {
    name: 'asyncapi',
    label: 'asyncapi.yaml',
    output: path.join(REPO_ROOT, 'asyncapi.yaml'),
    shared: false,
    content: () => compile('backend'),
    compiled: true
};

/**
 * The shared half, and the file the paired frontend holds as its `asyncapi.yaml`.
 *
 * Rebuilt by `postinstall` rather than committed: the spec-identity check hash-compares it across
 * the repos, and the paired frontend reads it from this checkout only after an install has built it.
 */
export const asyncapiPublicBundle: ContractBundle = {
    name: 'asyncapi-public',
    label: 'asyncapi.public.yaml',
    output: path.join(REPO_ROOT, 'asyncapi.public.yaml'),
    content: () => compile('shared'),
    compiled: true
};
