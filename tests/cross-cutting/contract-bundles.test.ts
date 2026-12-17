/**
 * Every document is exactly what it says it is built from. Two kinds, asked different things.
 *
 * COMPILED:   built from authored sources here. `openapi.yaml` from one OpenAPI document per module
 *             plus the root, joined by `redocly bundle`; the two AsyncAPI bundles merged through
 *             the YAML AST from one document per section. All are `.gitignore`d and rebuilt by
 *             `postinstall`, so "does the file equal a fresh build" is `npm run check:contracts`'s question,
 *             not a second Jest case over the same two calls.
 * GENERATED:  the API client collections (Bruno only today), produced whole from `openapi.yaml`
 *             and the demo dataset, with no fragments and no committed copy. What is asserted is
 *             the GENERATOR: each case builds a collection in memory and checks it, because a
 *             generator that stopped covering the contract is the real failure.
 * Comments:   a parse drops them, and every compiled bundle is parsed, so none carries one. The
 *             explanations sit in the module files beside what they explain. That is a placement,
 *             not a property checked here: a comment count cannot be told from noise.
 */

import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { parse as parseYaml } from 'yaml';
import {
    assembleBundle,
    CONTRACT_BUNDLES,
    isGenerated,
    readCommittedBundle,
    type ContractBundle
} from '../../scripts/contracts/bundle-registry';
import { MODULE_SECTIONS, moduleSpec } from '../../scripts/contracts/openapi-bundle';
import { allProbes } from '../../scripts/contracts/client-collections-bundle';
import { SHARED_FILES } from '../../scripts/pairing/spec-identity';
import * as generatedTypes from '../../src/types/asyncapi.generated';
import { enabledModules } from '../../src/modules';
import { REPO_ROOT } from '../../scripts/modules-on-disk';

/** How many requests a collection's folders hold, whichever key that tool nests them under. */
const counted = (groups: { items?: unknown[]; children?: unknown[] }[]): number =>
    groups.reduce((total, group) => total + (group.items ?? group.children ?? []).length, 0);

/**
 * Finds a bundle by name; a missing one fails loudly.
 * @throws {Error} when no bundle has that name
 */
const bundleByName = (name: string): ContractBundle => {
    const bundle = CONTRACT_BUNDLES.find((candidate) => candidate.name === name);
    if (!bundle) throw new Error(`no bundle named ${name}`);
    return bundle;
};

describe('every contract bundle', () => {
    it('produces exactly the shared files that are domain-shaped', () => {
        /**
         * The AUTHORED bundles the frontend receives are a subset of the cross-repo guard:
         * everything built here and copied over is also compared against that copy, because a fork
         * in one of those is a fork in what the two sides believe they share.
         *
         * Two kinds are exempt, and each exemption is itself the invariant.
         *
         * The client collections, because their fragments are GENERATED from `openapi.yaml` (which
         * is guarded) and the committed bundles are pinned to a fresh generation by the
         * byte-for-byte case above — so a frontend copy could never disagree without `openapi.yaml`
         * disagreeing first, which is why the frontend holds none.
         *
         * `asyncapi.yaml`, because the frontend holds `asyncapi.public.yaml` instead. That one MUST
         * be absent from the list rather than merely allowed to be: an entry for it would demand
         * the frontend carry the queue channels, which is the thing the split removed.
         *
         * Which bundles those are is read from `generated` and `shared` rather than listed here: a
         * list of names is a copy that goes stale the first time a bundle is added — silently, by
         * exempting nothing and demanding the new bundle be shared.
         */
        const guarded = new Set(SHARED_FILES.map(({ backend }) => backend));

        for (const bundle of CONTRACT_BUNDLES.filter((candidate) => !isGenerated(candidate))) {
            const file = path.relative(REPO_ROOT, bundle.output);
            expect(guarded.has(file)).toBe(bundle.shared !== false);
        }
    });
});

describe('MODULE_SECTIONS', () => {
    it('lists exactly the enabled modules that ship their own openapi.yaml', () => {
        /**
         * `openapi-bundle.ts` derives MODULE_SECTIONS from disk directly and throws on an
         * undeclared addition, but it cannot check itself against `enabledModules` — that would
         * pull in every module's code, which imports the generated `@api/` client the bundler
         * itself produces, and the bundler has to run before codegen. This is the second,
         * independent computation that catches a section outliving the module it named.
         */
        const shouldBeListed = enabledModules
            .map(({ name }) => name)
            .filter((name) =>
                existsSync(path.join(REPO_ROOT, 'src', 'modules', name, 'openapi.yaml'))
            );

        expect(new Set(MODULE_SECTIONS)).toEqual(new Set(shouldBeListed));
    });
});

/**
 * The slice of one path-item member this file reads: an operation's body declarations. A path item
 * also holds non-operation members (`x-versioned`, `parameters`), which read as having neither.
 */
interface Operation {
    /** The request body, when the operation takes one. */
    requestBody?: unknown;
    /** Status to response; `content` is present only on a response that carries a body. */
    responses?: Record<string, { content?: unknown }>;
}

describe('the OpenAPI bundle', () => {
    const openapi = bundleByName('openapi');

    it('gives every module a standalone document with a `paths` map, and schemas wherever an operation has a body', () => {
        for (const section of MODULE_SECTIONS) {
            const document_ = parseYaml(readFileSync(moduleSpec(section), 'utf8')) as {
                openapi?: string;
                paths?: Record<string, Record<string, Operation>>;
                components?: { schemas?: Record<string, unknown> };
            };

            /**
             * Standalone means standalone: a module document is valid OpenAPI on its own, which is
             * what lets it be linted and opened in an editor without the rest of the contract.
             */
            expect(document_.openapi).toBeDefined();
            /**
             * A components-only module (`access`) declares `paths: {}`: the key must exist, the
             * routes need not.
             */
            expect(document_.paths).toBeDefined();
            /**
             * Schemas are required as soon as any operation declares a request body or a response
             * with content. Only a document whose operations are ALL bodiless (a 204 and a shared
             * `$ref` 401) may have none; a components-only module has no operations, so it
             * still needs its schemas.
             */
            const operations = Object.values(document_.paths ?? {}).flatMap((item) =>
                Object.values(item)
            );
            const hasBody = operations.some(
                (operation) =>
                    operation.requestBody !== undefined ||
                    Object.values(operation.responses ?? {}).some(
                        (response) => response.content !== undefined
                    )
            );
            const schemaCount = Object.keys(document_.components?.schemas ?? {}).length;
            const needsSchemas = operations.length === 0 || hasBody;
            expect(needsSchemas ? schemaCount : 1).toBeGreaterThan(0);
        }
    });

    it('files every documented path under exactly one module, or the root', () => {
        const documented = Object.keys(
            (parseYaml(readCommittedBundle(openapi)) as { paths: Record<string, unknown> }).paths
        );

        const fromModules = MODULE_SECTIONS.flatMap((section) =>
            Object.keys(
                (
                    parseYaml(readFileSync(moduleSpec(section), 'utf8')) as {
                        paths?: Record<string, Record<string, Operation>>;
                    }
                ).paths ?? {}
            )
        );

        /**
         * Whatever the bundle documents and no module claims belongs to the root — the
         * application shell answering for itself: `GET /` (the client ping), `GET /livez`
         * (liveness) and `GET /readyz` (readiness) and `GET /.well-known/security.txt`,
         * all in `src/app/system-routes.ts`, and `GET /config` in `src/app/config-routes.ts`, none owned by a module.
         */
        const fromRoot = documented.filter((url) => !fromModules.includes(url));

        expect([...fromModules, ...fromRoot].toSorted()).toEqual(documented.toSorted());
        expect(new Set(fromModules).size).toBe(fromModules.length);
        expect(fromRoot.toSorted()).toEqual([
            '/',
            '/.well-known/security.txt',
            '/config',
            '/livez',
            '/readyz'
        ]);
    });
});

/** One committed AsyncAPI bundle, parsed. */
const asyncDocument = (
    name: string
): {
    servers: Record<string, { protocol: string }>;
    channels: Record<
        string,
        {
            address?: string;
            'x-transport'?: string;
            messages?: Record<string, { $ref?: string }>;
            servers?: { $ref: string }[];
        }
    >;
    operations: Record<
        string,
        { action: 'send' | 'receive'; channel: { $ref: string }; messages: { $ref: string }[] }
    >;
    components: { messages: Record<string, unknown>; schemas: Record<string, unknown> };
} => parseYaml(readCommittedBundle(bundleByName(name)));

describe.each([['asyncapi'], ['asyncapi-public']])('the %s bundle', (name) => {
    it('parses, and every channel declares a message every operation can reach', () => {
        /**
         * The generated realtime types are an output of these documents, so a bundle that parses
         * but has lost a channel forks `src/types/asyncapi.generated.ts` one `gen:asyncapi` later.
         */
        const document = asyncDocument(name);

        const channels = Object.entries(document.channels);
        expect(channels.length).toBeGreaterThan(0);

        for (const [channelName, channel] of channels) {
            const messageNames = Object.values(channel.messages ?? {}).map((message) =>
                (message.$ref ?? '').replace('#/components/messages/', '')
            );
            expect(messageNames.length).toBeGreaterThan(0);

            for (const message of messageNames)
                expect({
                    channel: channelName,
                    message,
                    known: message in document.components.messages
                }).toEqual({ channel: channelName, message, known: true });
        }

        /**
         * Every operation resolves to a channel that actually exists, and to one of that
         * channel's own messages — a bare `$ref` two sections could each get wrong independently.
         */
        for (const [operationId, operation] of Object.entries(document.operations)) {
            const channelName = operation.channel.$ref.replace('#/channels/', '');
            const channel = document.channels[channelName];

            expect({ operationId, channel: channelName, exists: channel !== undefined }).toEqual({
                operationId,
                channel: channelName,
                exists: true
            });

            for (const messageReference of operation.messages)
                expect({
                    operationId,
                    reference: messageReference.$ref,
                    boundToChannel: messageReference.$ref.startsWith(
                        `#/channels/${channelName}/messages/`
                    )
                }).toEqual({
                    operationId,
                    reference: messageReference.$ref,
                    boundToChannel: true
                });
        }
    });

    it('declares a server for every channel, and no server without one', () => {
        /**
         * A server travels with the section whose channels bind to it, which is what lets the
         * public bundle drop the broker. The failure that makes cheap: a section moved between
         * scopes and left its server behind, so one document advertises a transport nothing on it
         * can reach and the other names a transport it never declared.
         */
        const document = asyncDocument(name);
        const declared = Object.keys(document.servers);

        expect(declared.length).toBeGreaterThan(0);

        const bound = new Set(
            Object.values(document.channels).flatMap(
                (channel) =>
                    channel.servers?.map((reference) => reference.$ref.replace('#/servers/', '')) ??
                    declared
            )
        );

        expect([...bound].toSorted()).toEqual(declared.toSorted());
    });
});

/** A channel the public bundle must not carry: a queue, or a domain event. */
const backendOnly = (channel: string): boolean =>
    channel.startsWith('worker.') || channel.startsWith('domain.');

describe('the public AsyncAPI bundle', () => {
    it('carries the SSE channels and none of the backend-only ones', () => {
        /**
         * What the split is for. The frontend holds this file as its `asyncapi.yaml` and generates
         * its types from it, so a queue that leaked in would hand a browser the payload shape of a
         * message it can neither publish nor consume — and, worse, would read as a contract it is
         * expected to honour.
         */
        const full = Object.keys(asyncDocument('asyncapi').channels);
        const shared = Object.keys(asyncDocument('asyncapi-public').channels);

        expect(shared).toEqual(full.filter((channel) => !backendOnly(channel)));
        expect(full.some((channel) => channel.startsWith('worker.'))).toBe(true);
    });

    it('never carries the domain events, which are not a promise to an API client', () => {
        /**
         * A domain event is the modules' own business: the outbox validates against it and no
         * client subscribes to it. The partner-facing webhook catalogue is a different section.
         */
        const full = Object.keys(asyncDocument('asyncapi').channels);
        const shared = Object.keys(asyncDocument('asyncapi-public').channels);

        expect(full.some((channel) => channel.startsWith('domain.'))).toBe(true);
        expect(shared.filter((channel) => channel.startsWith('domain.'))).toEqual([]);
    });

    it('is a strict subset of the full contract, preamble included', () => {
        /**
         * Two bundles from one set of sections: anything the shared half says, the full one says
         * identically. A drift here means the merge stopped being the same merge.
         */
        const full = asyncDocument('asyncapi');
        const shared = asyncDocument('asyncapi-public');

        for (const [channel, definition] of Object.entries(shared.channels))
            expect(full.channels[channel]).toEqual(definition);
        for (const [server, definition] of Object.entries(shared.servers))
            expect(full.servers[server]).toEqual(definition);
        for (const [operationId, definition] of Object.entries(shared.operations))
            expect(full.operations[operationId]).toEqual(definition);
        for (const [message, definition] of Object.entries(shared.components.messages))
            expect(full.components.messages[message]).toEqual(definition);
    });
});

describe('the domain-events section', () => {
    /** The in-process events, as decided: every other domain event is stored through the outbox. */
    const IN_PROCESS_EVENTS = ['outbox.event_dead', 'webhook.subscription_auto_disabled'];

    /** Every `domain.*` channel of the full bundle, by key. */
    const domainChannels = Object.entries(asyncDocument('asyncapi').channels).filter(([key]) =>
        key.startsWith('domain.')
    );

    it('binds no channel to a server, and tags each one outbox or in-process', () => {
        /**
         * Neither transport is a broker. A server here would put a domain event on a transport it
         * never travels, and the generator reads `x-transport`, not a server, to find it.
         */
        expect(domainChannels.length).toBeGreaterThan(0);
        for (const [key, channel] of domainChannels) {
            expect([key, channel.servers]).toEqual([key, undefined]);
            expect(['outbox', 'in-process']).toContain(channel['x-transport']);
        }
    });

    it('names each channel after its address, and the address is what the outbox stores', () => {
        for (const [key, channel] of domainChannels)
            expect([key, channel.address]).toEqual([key, key.replace(/^domain\./u, '')]);
    });

    it('lists exactly the declared channels in the generated name list', () => {
        const addresses = domainChannels.map(([, channel]) => channel.address).toSorted();

        expect([...generatedTypes.DOMAIN_EVENT_NAMES].toSorted()).toEqual(addresses);
    });

    it('stores every event except the decided in-process ones', () => {
        const inProcess = domainChannels
            .filter(([, channel]) => channel['x-transport'] === 'in-process')
            .map(([, channel]) => channel.address)
            .toSorted();

        expect(inProcess).toEqual(IN_PROCESS_EVENTS);
    });

    it('has no channel constant of its own: an event is named by its address', () => {
        /**
         * A `DOMAIN_CHANNELS` group would be a second list of the same names, and the webhook
         * namespaces (`order.*`, `payment.*`) must not pick up a `domain.` key either.
         */
        expect(generatedTypes).not.toHaveProperty('DOMAIN_CHANNELS');
        const constants = Object.entries(generatedTypes)
            .filter(([name]) => name.endsWith('_CHANNELS'))
            .flatMap(([, group]) =>
                typeof group === 'object' ? Object.values(group).map(String) : []
            );

        expect(constants.filter((channel) => channel.startsWith('domain.'))).toEqual([]);
    });
});

describe('the API client collections', () => {
    /**
     * Built here rather than read off disk: they are `.gitignore`d, so on a clean checkout there is
     * nothing to read. Generated once for the whole block — the generator walks every module
     * contract and synthesises an example per operation, which is not work worth repeating per
     * case.
     */
    const generated = new Map<string, string>();
    let probeCount = 0;
    let probeNames: string[] = [];

    beforeAll(() =>
        Promise.all(
            CONTRACT_BUNDLES.filter((bundle) => isGenerated(bundle)).map((bundle) =>
                assembleBundle(bundle).then((document) => generated.set(bundle.name, document))
            )
        )
            .then(() => allProbes())
            .then((probes) => {
                probeCount = probes.length;
                probeNames = probes.map(({ name }) => name);
            })
    );

    const collection = (name: string): string => {
        const document = generated.get(name);
        if (document === undefined) throw new Error(`no generated bundle named ${name}`);
        return document;
    };

    it('parses, so a mis-sliced fragment cannot reach a developer as a broken import', () => {
        expect(() => parseYaml(collection('bruno'))).not.toThrow();
    });

    it('leaves no probe token unresolved', () => {
        /**
         * A probe writes `{{seedSoftDeletedProductId}}` rather than pasting an id, and the
         * generator throws on a token it does not know — but a token that never reached the
         * generator (a typo in a key it does not scan, a probe field added later) would ship as a
         * literal.
         */
        expect(collection('bruno')).not.toContain('{{seed');
    });

    it('names no probe twice', () => {
        /**
         * The name is what someone reads in a folder of 70 requests; two probes under one name
         * would make a failing request unaddressable by name.
         */
        expect(new Set(probeNames).size).toBe(probeNames.length);
    });

    it('carries one request per operation the contract declares', () => {
        /**
         * This is the assertion that would have caught the rot they were generated to end: before
         * it, the collections covered 37 of 56 operations and named no feedback, locales or
         * observability endpoint, while some requests pointed at URLs the app had stopped serving.
         */
        const contract = parseYaml(readCommittedBundle(bundleByName('openapi'))) as {
            paths: Record<string, Record<string, unknown>>;
        };
        const methods = new Set(['get', 'post', 'put', 'patch', 'delete']);
        const operations = Object.entries(contract.paths).flatMap(([template, item]) =>
            Object.keys(item)
                .filter((key) => methods.has(key))
                .map((method) => `${method} ${template}`)
        );

        const bruno = parseYaml(collection('bruno')) as {
            items: { items?: unknown[] }[];
        };

        /**
         * The collection also carries the probes — the requests the contract cannot describe, so
         * that they are the only difference between what it holds and what the API declares.
         */
        const probes = probeCount;
        expect(probes).toBeGreaterThan(0);

        expect(counted(bruno.items)).toBe(operations.length + probes);
    });
});
