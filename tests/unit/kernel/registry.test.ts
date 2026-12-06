/**
 * `registerModules` — the whole of what the registry does at boot.
 *
 * Two properties, and there is nothing else left to assert: every module's `subscribe` is called,
 * and a module that declares none is not a special case. There is no duplicate-name,
 * unknown-dependency or cycle check to assert: `AppModule` itself carries no `dependsOn` field —
 * that question is answered by each module's own `module.yaml`, enforced by
 * `.dependency-cruiser.cjs`, not by anything `registerModules` does at boot.
 */
import { z } from 'zod';
import {
    registerModules,
    resolveTranslatables,
    resolvePersonalDataSections,
    resolveAccountViews,
    resolvePersonalDataMinimisers,
    resolvePublicEvents,
    resolveSitemapSources,
    resolveStaffReadPurposes,
    resolveLanguageNeutralReads,
    resolveFigures,
    type AppModule
} from '@kernel/registry';
import { coreAuditActions } from '@infrastructure/observability/audit';

/** One locale's rules for the two stub entities: a single optional string each. */
const titleRules = z.strictObject({ title: z.string().optional() });

/** A rules schema that accepts an optional body. */
const bodyRules = z.strictObject({ body: z.string().optional() });

it('calls subscribe on every module that declares one', () => {
    const first = jest.fn();
    const second = jest.fn();
    const modules: AppModule[] = [
        { name: 'first', subscribe: first, personalData: 'none' },
        { name: 'second', subscribe: second, personalData: 'none' }
    ];

    registerModules(modules);

    expect(first).toHaveBeenCalledTimes(1);
    expect(second).toHaveBeenCalledTimes(1);
});

it('skips a module with no subscribe, rather than treating it as a mistake', () => {
    /**
     * `audit-logs` and `tasks` both declare none: a module with nothing to react to is
     * ordinary, and the optional call is what says so.
     */
    const subscribe = jest.fn();

    expect(() =>
        registerModules([
            { name: 'headless', personalData: 'none' },
            { name: 'listener', subscribe, personalData: 'none' }
        ])
    ).not.toThrow();
    expect(subscribe).toHaveBeenCalledTimes(1);
});

/**
 * `resolveTranslatables` — the same flattening `resolveImageTargets` does, one lookup keyed by
 * `entityType` instead of one keyed by `collection`. Nothing else validates it here: whether an
 * entry names a REAL collection and REAL fields is `tests/cross-cutting/translatable-targets.test.ts`.
 */
describe('resolveTranslatables', () => {
    it('flattens every module into one lookup keyed by entityType', () => {
        const sourceOfProduct = jest.fn();
        const sourceOfPage = jest.fn();
        const modules: AppModule[] = [
            {
                name: 'products',
                translatables: {
                    product: {
                        collection: 'products',
                        fieldRules: titleRules,
                        cacheTag: 'products',
                        revisionOf: jest.fn(),
                        sourceOf: sourceOfProduct,
                        markEdited: jest.fn()
                    }
                },
                personalData: 'none'
            },
            {
                name: 'pages',
                translatables: {
                    page: {
                        collection: 'pages',
                        fieldRules: bodyRules,
                        cacheTag: 'pages',
                        revisionOf: jest.fn(),
                        sourceOf: sourceOfPage,
                        markEdited: jest.fn()
                    }
                },
                personalData: 'none'
            }
        ];

        expect(resolveTranslatables(modules)).toEqual({
            product: {
                collection: 'products',
                fieldRules: titleRules,
                cacheTag: 'products',
                revisionOf: expect.any(Function),
                sourceOf: sourceOfProduct,
                markEdited: expect.any(Function)
            },
            page: {
                collection: 'pages',
                fieldRules: bodyRules,
                cacheTag: 'pages',
                revisionOf: expect.any(Function),
                sourceOf: sourceOfPage,
                markEdited: expect.any(Function)
            }
        });
    });

    it('is an empty lookup when no module declares one', () => {
        expect(resolveTranslatables([{ name: 'headless', personalData: 'none' }])).toEqual({});
    });

    it('refuses to boot when two modules declare the same entityType, instead of keeping one', () => {
        const target = {
            collection: 'products',
            fieldRules: titleRules,
            cacheTag: 'products',
            revisionOf: jest.fn(),
            sourceOf: jest.fn(),
            markEdited: jest.fn()
        };
        const modules: AppModule[] = [
            { name: 'products', translatables: { product: target }, personalData: 'none' },
            { name: 'catalogue', translatables: { product: target }, personalData: 'none' }
        ];

        expect(() => resolveTranslatables(modules)).toThrow(/"product"/);
    });
});

/**
 * `resolvePersonalDataSections` — the same flattening as `resolveTranslatables`, into a flat
 * array rather than a lookup: several modules may each contribute one section, in declaration
 * order, and `'none'` contributes nothing.
 */
describe('resolvePersonalDataSections', () => {
    it('flattens every module into one array, in declaration order', () => {
        const usersCollect = jest.fn();
        const addressesCollect = jest.fn();
        const modules: AppModule[] = [
            { name: 'users', personalData: [{ section: 'profile', collect: usersCollect }] },
            {
                name: 'addresses',
                personalData: [{ section: 'addresses', collect: addressesCollect }]
            },
            { name: 'antibot', personalData: 'none' }
        ];

        expect(resolvePersonalDataSections(modules)).toEqual([
            { section: 'profile', collect: usersCollect },
            { section: 'addresses', collect: addressesCollect }
        ]);
    });

    it('is an empty array when every module says none', () => {
        expect(
            resolvePersonalDataSections([
                { name: 'antibot', personalData: 'none' },
                { name: 'observability', personalData: 'none' }
            ])
        ).toEqual([]);
    });

    it('collects every section a single module contributes, not just its first', () => {
        const profile = jest.fn();
        const sessions = jest.fn();
        const modules: AppModule[] = [
            {
                name: 'users',
                personalData: [
                    { section: 'profile', collect: profile },
                    { section: 'sessions', collect: sessions }
                ]
            }
        ];

        expect(resolvePersonalDataSections(modules)).toEqual([
            { section: 'profile', collect: profile },
            { section: 'sessions', collect: sessions }
        ]);
    });
});

/**
 * `resolveAccountViews` — one list in declaration order; a module with no `accountView` adds
 * nothing.
 */
describe('resolveAccountViews', () => {
    it('lists every module’s part in declaration order and skips a module with none', () => {
        const first = jest.fn(() => Promise.resolve({}));
        const second = jest.fn(() => Promise.resolve({}));
        const modules: AppModule[] = [
            { name: 'first', accountView: first, personalData: 'none' },
            { name: 'headless', personalData: 'none' },
            { name: 'second', accountView: second, personalData: 'none' }
        ];

        expect(resolveAccountViews(modules)).toEqual([first, second]);
    });

    it('is an empty list when no module adds a part', () => {
        expect(resolveAccountViews([{ name: 'headless', personalData: 'none' }])).toEqual([]);
    });
});

/**
 * `resolvePublicEvents` — the same flattening `resolveTranslatables` does, one lookup
 * keyed by domain event name instead of `entityType`. Whether an entry's projection actually
 * matches a real, currently-firing domain event is
 * `tests/cross-cutting/webhook-event-producers-core.test.ts`'s job, not this one's.
 */
/** `resolvePersonalDataMinimisers` — only the sections that declare a `minimise` hook contribute. */
describe('resolvePersonalDataMinimisers', () => {
    it('collects the declared hooks in order and skips sections and modules with none', () => {
        const addresses = jest.fn();
        const orders = jest.fn();
        const modules: AppModule[] = [
            {
                name: 'addresses',
                personalData: [{ section: 'addresses', collect: jest.fn(), minimise: addresses }]
            },
            { name: 'cart', personalData: [{ section: 'cart', collect: jest.fn() }] },
            { name: 'antibot', personalData: 'none' },
            {
                name: 'orders',
                personalData: [{ section: 'orders', collect: jest.fn(), minimise: orders }]
            }
        ];

        expect(resolvePersonalDataMinimisers(modules)).toEqual([addresses, orders]);
    });
});

describe('resolvePublicEvents', () => {
    it('flattens every module into one lookup keyed by domain event name', () => {
        const toOrderCreated = jest.fn();
        const toPaymentSucceeded = jest.fn();
        const modules: AppModule[] = [
            {
                name: 'orders',
                publicEvents: { 'order.created': { toPublicEvent: toOrderCreated } },
                personalData: 'none'
            },
            {
                name: 'payments',
                publicEvents: { 'payment.succeeded': { toPublicEvent: toPaymentSucceeded } },
                personalData: 'none'
            }
        ];

        expect(resolvePublicEvents(modules)).toEqual({
            'order.created': { toPublicEvent: toOrderCreated },
            'payment.succeeded': { toPublicEvent: toPaymentSucceeded }
        });
    });

    it('is an empty lookup when no module declares one', () => {
        expect(resolvePublicEvents([{ name: 'headless', personalData: 'none' }])).toEqual({});
    });

    it('refuses to boot when two modules declare the same domain event, instead of keeping one', () => {
        const target = { toPublicEvent: jest.fn() };
        const modules: AppModule[] = [
            { name: 'orders', publicEvents: { 'order.created': target }, personalData: 'none' },
            { name: 'catalogue', publicEvents: { 'order.created': target }, personalData: 'none' }
        ];

        expect(() => resolvePublicEvents(modules)).toThrow(/"order\.created"/);
    });
});

describe('resolveSitemapSources', () => {
    /** A source that lists nothing: only its place in the lookup is under test. */
    const source = { count: () => Promise.resolve(0), page: () => Promise.resolve([]) };

    it('flattens every module into one lookup keyed by source name', () => {
        const modules: AppModule[] = [
            { name: 'notes', sitemapSources: { notes: source }, personalData: 'none' },
            { name: 'sitemap', sitemapSources: { pages: source }, personalData: 'none' }
        ];

        expect(resolveSitemapSources(modules)).toEqual({ notes: source, pages: source });
    });

    it('is an empty lookup when no module declares one', () => {
        expect(resolveSitemapSources([{ name: 'headless', personalData: 'none' }])).toEqual({});
    });

    it('refuses to boot when two modules declare the same source, instead of keeping one', () => {
        const modules: AppModule[] = [
            { name: 'notes', sitemapSources: { notes: source }, personalData: 'none' },
            { name: 'blog', sitemapSources: { notes: source }, personalData: 'none' }
        ];

        expect(() => resolveSitemapSources(modules)).toThrow(/"notes"/);
    });

    it.each(['blog-posts', 'Notes', 'notes2', '', 'a'.repeat(33)])(
        'refuses a name that is not lowercase letters (%j)',
        (name) => {
            const modules: AppModule[] = [
                { name: 'blog', sitemapSources: { [name]: source }, personalData: 'none' }
            ];

            expect(() => resolveSitemapSources(modules)).toThrow(/lowercase letters/);
        }
    );
});

describe('resolveStaffReadPurposes', () => {
    it('merges every module declaration into one lookup keyed by audit action', () => {
        const modules: AppModule[] = [
            {
                name: 'first',
                staffReadPurposes: { [coreAuditActions.SECURITY_FORBIDDEN]: 'handling a refusal' },
                personalData: 'none'
            },
            {
                name: 'second',
                staffReadPurposes: { [coreAuditActions.SECURITY_UNAUTHORIZED]: 'handling a login' },
                personalData: 'none'
            },
            { name: 'quiet', personalData: 'none' }
        ];

        expect(resolveStaffReadPurposes(modules)).toEqual({
            'security.forbidden': 'handling a refusal',
            'security.unauthorized': 'handling a login'
        });
    });

    it('refuses to boot when two modules declare the same action, instead of keeping one', () => {
        const declared = { [coreAuditActions.SECURITY_FORBIDDEN]: 'handling a refusal' };
        const modules: AppModule[] = [
            { name: 'first', staffReadPurposes: declared, personalData: 'none' },
            { name: 'second', staffReadPurposes: declared, personalData: 'none' }
        ];

        expect(() => resolveStaffReadPurposes(modules)).toThrow(/"security\.forbidden"/);
    });
});

describe('resolveLanguageNeutralReads', () => {
    it('lists every module’s declared reads in module order, and nothing for a module with none', () => {
        const modules: AppModule[] = [
            {
                name: 'first',
                languageNeutralReads: ['/first', '/first/{id}'],
                personalData: 'none'
            },
            { name: 'quiet', personalData: 'none' },
            { name: 'second', languageNeutralReads: ['/second'], personalData: 'none' }
        ];

        expect(resolveLanguageNeutralReads(modules)).toEqual(['/first', '/first/{id}', '/second']);
    });

    it('refuses to boot when two modules declare the same read, instead of keeping one', () => {
        const modules: AppModule[] = [
            { name: 'first', languageNeutralReads: ['/shared'], personalData: 'none' },
            { name: 'second', languageNeutralReads: ['/shared'], personalData: 'none' }
        ];

        expect(() => resolveLanguageNeutralReads(modules)).toThrow(/"\/shared"/);
    });
});

describe('resolveFigures', () => {
    it('merges every module under `<module>.<key>`, in module order', () => {
        const readLow = jest.fn();
        const readReserved = jest.fn();
        const readTotal = jest.fn();
        const modules: AppModule[] = [
            {
                name: 'stock',
                figures: { low: readLow, reserved: readReserved },
                personalData: 'none'
            },
            { name: 'quiet', personalData: 'none' },
            { name: 'people', figures: { total: readTotal }, personalData: 'none' }
        ];

        const lookup = resolveFigures(modules);

        expect(Object.keys(lookup)).toEqual(['stock.low', 'stock.reserved', 'people.total']);
        expect(lookup['stock.low']).toBe(readLow);
        expect(lookup['people.total']).toBe(readTotal);
    });

    it('adds nothing for a module that declares none', () => {
        expect(resolveFigures([{ name: 'quiet', personalData: 'none' }])).toEqual({});
    });

    it('keeps the same short key of two modules as two figures', () => {
        const modules: AppModule[] = [
            { name: 'a', figures: { total: jest.fn() }, personalData: 'none' },
            { name: 'b', figures: { total: jest.fn() }, personalData: 'none' }
        ];

        expect(Object.keys(resolveFigures(modules))).toEqual(['a.total', 'b.total']);
    });

    it('refuses to boot when two manifests of one name declare the same key', () => {
        const modules: AppModule[] = [
            { name: 'a', figures: { total: jest.fn() }, personalData: 'none' },
            { name: 'a', figures: { total: jest.fn() }, personalData: 'none' }
        ];

        expect(() => resolveFigures(modules)).toThrow(/overview figure.*"a\.total"/);
    });
});
