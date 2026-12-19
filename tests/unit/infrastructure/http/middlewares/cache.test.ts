/**
 * The HTTP response cache: the key, the headers, the envelope, the TTL policy and the size gate.
 *
 * Everything the adapter underneath does NOT decide. It stores bytes under a key; which bytes,
 * for how long, and up to what size are response questions, and they are answered here — so the
 * TTL clamp and the byte limit are exercised against their real implementations rather than a
 * mock, and only the Redis round-trip is stubbed.
 *
 * `NODE_ENV` is 'test' under jest, so the development TTL ceiling applies to every case below.
 * The blocks that are not about clamping switch it off with `NODE_REDIS_CACHE_DEV_TTL_MAX=0`,
 * which means "no cap" — otherwise every declared TTL would silently arrive as 30.
 */
import { createHash } from 'node:crypto';
import { asStub } from '@tests/stub';
import type { NextFunction, Request, Response } from 'express';
import {
    environmentCache,
    invalidateCache,
    markDraftPreview,
    noStore,
    privateNoCache,
    publicNoCache,
    resolveCacheTtl,
    setCache
} from '@infrastructure/http/middlewares/cache';
import * as cache from '@infrastructure/adapters/cache';
import { cacheRequestsTotal } from '@infrastructure/observability/metrics-cache';
import { setEnvironment } from '@tests/environment';

jest.mock('@infrastructure/adapters/cache', () => ({
    getCacheValue: jest.fn(),
    setCacheValue: jest.fn(),
    invalidateCacheTagsLogged: jest.fn(),
    claimCacheRefresh: jest.fn()
}));

// The size gate logs the entry it refuses; silence it so a passing run is quiet.
jest.mock('@infrastructure/adapters/logger', () => ({
    logger: { info: jest.fn(), warn: jest.fn(), error: jest.fn(), debug: jest.fn() }
}));

/** Stands in for the client's `edCache`; the cases assert how it was called. */
const mockedCache = jest.mocked(cache);

/**
 * The `scopeKey` every test below uses unless it is specifically exercising
 * `CacheOptions.scopeKey` itself — a caller who always shares the one answer every other
 * caller does, the ordinary case for every route in this suite's fixtures.
 */
const GUEST_SCOPE = () => true;

/** A response stub that records what the code under test sets and sends. */
const createResponse = () => {
    const headers: Record<string, string> = {};
    const listeners = new Map<string, () => void>();

    // Annotated: the stub's own callbacks return `response`, so inference would be circular.
    const response: Response = asStub<Response>({
        statusCode: 200,
        locals: {},
        set: jest.fn((name: string, value: string) => {
            headers[name.toLowerCase()] = value;
            return response;
        }),
        status: jest.fn((statusCode: number) => {
            response.statusCode = statusCode;
            return response;
        }),
        /**
         * Express appends rather than replaces, and the real stack already carries `Vary: Origin`
         * from CORS — so the mock has to append too, or a test could pass while the real response
         * dropped a header it must keep.
         */
        vary: jest.fn((field: string) => {
            const existing = headers.vary;
            headers.vary = existing ? `${existing}, ${field}` : field;
            return response;
        }),
        setHeader: jest.fn((name: string, value: string) => {
            headers[name.toLowerCase()] = value;
            return response;
        }),
        get: jest.fn((name: string) => headers[name.toLowerCase()]),
        getHeader: jest.fn((name: string) => headers[name.toLowerCase()]),
        json: jest.fn((body: unknown) => body),
        on: jest.fn((event: string, handler: () => void) => {
            listeners.set(event, handler);
            return response;
        })
    });

    return { response, headers, listeners };
};

/** Runs `setCache` over a GET whose response may already carry the dead-session clear; answers the headers. */
const runWithCookie = async (setCookie: boolean) => {
    const middleware = setCache(60, {
        tags: ['products'],
        keyParameters: [],
        scopeKey: GUEST_SCOPE
    });
    const { response, headers } = createResponse();
    if (setCookie) response.setHeader('Set-Cookie', '__Host-session=; Max-Age=0');

    await middleware(
        asStub<Request>({
            method: 'GET',
            originalUrl: '/products',
            query: {},
            locale: 'en'
        }),
        response,
        jest.fn() as NextFunction
    );
    response.statusCode = 200;
    response.json({ success: true });
    return headers;
};

/** Runs the middleware and returns the key it looked up. */
const keyFor = async (
    query: Record<string, unknown>,
    keyParameters: readonly string[],
    originalUrl = '/products'
) => {
    mockedCache.getCacheValue.mockResolvedValue(undefined);
    const middleware = setCache(60, { tags: ['products'], keyParameters, scopeKey: GUEST_SCOPE });
    await middleware(
        asStub<Request>({ method: 'GET', originalUrl, query, locale: 'en' }),
        createResponse().response,
        jest.fn() as NextFunction
    );
    const { calls } = mockedCache.getCacheValue.mock;
    return calls.at(-1)?.[0];
};

/**
 * The key for one request written as a POST body instead of a query string.
 *
 * `keyAs` is what unifies the two spellings, so it is passed on both sides of every comparison
 * below — the point being tested is that transport and method stop mattering, not that they are
 * ignored generally.
 */
const bodyKeyFor = async (
    body: Record<string, unknown>,
    keyParameters: readonly string[],
    keyAs = 'products:search'
) => {
    mockedCache.getCacheValue.mockResolvedValue(undefined);
    const middleware = setCache(60, {
        tags: ['products'],
        keyParameters,
        keyAs,
        scopeKey: GUEST_SCOPE
    });
    await middleware(
        asStub<Request>({
            method: 'POST',
            originalUrl: '/products/search',
            query: {},
            body,
            locale: 'en'
        }),
        createResponse().response,
        jest.fn() as NextFunction
    );
    return mockedCache.getCacheValue.mock.calls.at(-1)?.[0];
};

/** The same, for the GET spelling — `keyFor` without a `keyAs` cannot be compared against it. */
const sharedQueryKeyFor = async (
    query: Record<string, unknown>,
    keyParameters: readonly string[],
    keyAs = 'products:search'
) => {
    mockedCache.getCacheValue.mockResolvedValue(undefined);
    const middleware = setCache(60, {
        tags: ['products'],
        keyParameters,
        keyAs,
        scopeKey: GUEST_SCOPE
    });
    await middleware(
        asStub<Request>({ method: 'GET', originalUrl: '/products', query, locale: 'en' }),
        createResponse().response,
        jest.fn() as NextFunction
    );
    return mockedCache.getCacheValue.mock.calls.at(-1)?.[0];
};

/** Drive one MISS through the middleware and let the controller answer with `body`. */
const storeThrough = async (body: unknown, seconds = 60) => {
    mockedCache.getCacheValue.mockResolvedValue(undefined);
    const middleware = setCache(seconds, {
        tags: ['products'],
        keyParameters: [],
        scopeKey: GUEST_SCOPE
    });
    const { response } = createResponse();

    await middleware(
        asStub<Request>({ method: 'GET', originalUrl: '/products', query: {}, locale: 'en' }),
        response,
        jest.fn() as NextFunction
    );

    response.statusCode = 200;
    response.json(body);
};

/** An entry still inside its soft TTL — the ordinary HIT path. */
const freshEnvelope = (body: unknown) =>
    JSON.stringify({ status: 200, body, savedAt: Date.now(), staleAt: Date.now() + 60_000 });

/** An entry past its soft TTL but still inside Redis' own `ttl + grace` window. */
const staleEnvelope = (body: unknown) =>
    JSON.stringify({ status: 200, body, savedAt: Date.now() - 61_000, staleAt: Date.now() - 1000 });

/** A plain `GET /products` request — the refresh-ahead cases below don't care about the key. */
const staleGetRequest = () =>
    asStub<Request>({ method: 'GET', originalUrl: '/products', query: {}, locale: 'en' });

/** A `keyValues` that parses `minPrice` like a number, and refuses what is not one. */
const parseNumber = (request: Request): Record<string, unknown> | undefined => {
    const raw = (request.query as Record<string, unknown>).minPrice;
    const value = Number(raw);
    return Number.isNaN(value) ? undefined : { minPrice: value };
};

/** A `keyValues` that always answers one `sort` list. */
const sortedBy = (sort: string[]) => (): Record<string, unknown> => ({ sort });

/** The key `setCache` looked up for `query`, with `keyValues` and `ordered` as given. */
const parsedKeyFor = async (
    query: Record<string, unknown>,
    keying: {
        keyValues?: (request: Request) => Record<string, unknown> | undefined;
        ordered?: readonly string[];
    } = {}
) => {
    mockedCache.getCacheValue.mockReset();
    mockedCache.getCacheValue.mockResolvedValue(undefined);
    const middleware = setCache(60, {
        tags: ['products'],
        keyParameters: ['minPrice', 'sort'],
        keyValues: keying.keyValues ?? parseNumber,
        orderedKeyParameters: keying.ordered,
        scopeKey: GUEST_SCOPE
    });
    await middleware(
        asStub<Request>({ method: 'GET', originalUrl: '/products', query, locale: 'en' }),
        createResponse().response,
        jest.fn() as NextFunction
    );
    return mockedCache.getCacheValue.mock.calls.at(-1)?.[0];
};

/** One GET through a neutral `setCache`, in the given language; answers what it did. */
const neutralGet = async (locale: string, cached?: string) => {
    mockedCache.getCacheValue.mockResolvedValue(cached);
    const middleware = setCache(60, {
        keyParameters: [],
        languageNeutral: true,
        scopeKey: GUEST_SCOPE
    });
    const { response, headers } = createResponse();
    await middleware(
        asStub<Request>({ method: 'GET', originalUrl: '/shop', query: {}, locale }),
        response,
        jest.fn() as NextFunction
    );
    return { response, headers };
};

describe('setCache', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        // clearAllMocks keeps implementations: without this a case that never set one leans on whichever ran before it.
        mockedCache.getCacheValue.mockResolvedValue(undefined);
        // No cap: these cases are about the key and the headers, not about clamping.
        setEnvironment({ NODE_REDIS_CACHE_DEV_TTL_MAX: '0' });
    });

    it('returns a cached response when Redis has a match', async () => {
        mockedCache.getCacheValue.mockResolvedValue(
            JSON.stringify({
                status: 200,
                body: { success: true },
                savedAt: Date.now(),
                staleAt: Date.now() + 60_000
            })
        );

        const middleware = setCache(60, {
            tags: ['products'],
            keyParameters: ['page'],
            scopeKey: GUEST_SCOPE
        });
        const { response, headers } = createResponse();
        const next = jest.fn() as NextFunction;
        const request = asStub<Request>({
            method: 'GET',
            originalUrl: '/products?page=1',
            query: { page: '1' },
            locale: 'en'
        });

        await middleware(request, response, next);

        expect(mockedCache.getCacheValue).toHaveBeenCalledWith(
            `GET:/products?${createHash('sha256').update('page="1"').digest('hex')}:guest:en`
        );
        expect(headers['cache-status']).toMatch(/; hit; ttl=\d+/);
        expect(response.status).toHaveBeenCalledWith(200);
        expect(response.json).toHaveBeenCalledWith({ success: true });
        expect(next).not.toHaveBeenCalled();
    });

    it('replays the tag a stored entry carries, before the body goes out', async () => {
        mockedCache.getCacheValue.mockResolvedValue(
            JSON.stringify({
                status: 200,
                body: { id: 'p1' },
                savedAt: Date.now(),
                staleAt: Date.now() + 60_000,
                etag: '"4.abc"'
            })
        );
        const middleware = setCache(60, { keyParameters: [], scopeKey: GUEST_SCOPE });
        const { response, headers } = createResponse();
        const order: string[] = [];
        jest.mocked(response.setHeader).mockImplementation((name: string) => {
            order.push(`header:${name}`);
            return response;
        });
        jest.mocked(response.json).mockImplementation(() => {
            order.push('json');
            return response;
        });

        await middleware(
            asStub<Request>({ method: 'GET', originalUrl: '/p', query: {}, locale: 'en' }),
            response,
            jest.fn() as NextFunction
        );

        expect(response.setHeader).toHaveBeenCalledWith('ETag', '"4.abc"');
        expect(order).toEqual(['header:ETag', 'json']);
        expect(headers['cache-status']).toContain('hit');
    });

    it('sends no tag for an entry stored without one: Express mints its own', async () => {
        mockedCache.getCacheValue.mockResolvedValue(
            JSON.stringify({
                status: 200,
                body: {},
                savedAt: Date.now(),
                staleAt: Date.now() + 60_000
            })
        );
        const middleware = setCache(60, { keyParameters: [], scopeKey: GUEST_SCOPE });
        const { response } = createResponse();

        await middleware(
            asStub<Request>({ method: 'GET', originalUrl: '/p', query: {}, locale: 'en' }),
            response,
            jest.fn() as NextFunction
        );

        expect(response.setHeader).not.toHaveBeenCalled();
    });

    /**
     * RFC 9111 §5.1: the hit says how long Redis already held the answer, so the browser keeps it
     * for `max-age` minus that, not for a whole new `max-age`.
     */
    it('sends the seconds since the entry was saved as Age on a hit', async () => {
        mockedCache.getCacheValue.mockResolvedValue(
            JSON.stringify({
                status: 200,
                body: {},
                savedAt: Date.now() - 12_000,
                staleAt: Date.now() + 48_000
            })
        );
        const { response, headers } = createResponse();

        await setCache(60, { keyParameters: [], scopeKey: GUEST_SCOPE })(
            staleGetRequest(),
            response,
            jest.fn() as NextFunction
        );

        expect(Number(headers.age)).toBeGreaterThanOrEqual(12);
        expect(Number(headers.age)).toBeLessThanOrEqual(13);
    });

    it('sends Age on a stale hit served while another caller rebuilds', async () => {
        mockedCache.getCacheValue.mockResolvedValue(
            JSON.stringify({
                status: 200,
                body: {},
                savedAt: Date.now() - 70_000,
                staleAt: Date.now() - 10_000
            })
        );
        mockedCache.claimCacheRefresh.mockResolvedValue(false);
        const { response, headers } = createResponse();

        await setCache(60, { keyParameters: [], scopeKey: GUEST_SCOPE })(
            staleGetRequest(),
            response,
            jest.fn() as NextFunction
        );

        expect(Number(headers.age)).toBeGreaterThanOrEqual(70);
        expect(Number(headers.age)).toBeLessThanOrEqual(71);
    });

    it('sends no Age on a miss', async () => {
        mockedCache.getCacheValue.mockResolvedValue(undefined);
        const { response, headers } = createResponse();

        await setCache(60, { keyParameters: [], scopeKey: GUEST_SCOPE })(
            staleGetRequest(),
            response,
            jest.fn() as NextFunction
        );

        expect(headers).not.toHaveProperty('age');
    });

    it('serves an entry without a save time as a miss', async () => {
        mockedCache.getCacheValue.mockResolvedValue(
            JSON.stringify({ status: 200, body: {}, staleAt: Date.now() + 60_000 })
        );
        const { response, headers } = createResponse();
        const next = jest.fn() as NextFunction;

        await setCache(60, { keyParameters: [], scopeKey: GUEST_SCOPE })(
            staleGetRequest(),
            response,
            next
        );

        expect(headers['cache-status']).toContain('fwd=miss');
        expect(headers).not.toHaveProperty('age');
        expect(next).toHaveBeenCalled();
    });

    it('stores the save time with the entry, so a hit can compute Age', async () => {
        mockedCache.getCacheValue.mockResolvedValue(undefined);
        const { response } = createResponse();
        await setCache(60, { keyParameters: [], scopeKey: GUEST_SCOPE })(
            staleGetRequest(),
            response,
            jest.fn() as NextFunction
        );

        response.json({ id: 'p1' });

        expect(mockedCache.setCacheValue).toHaveBeenCalledWith(
            expect.any(String),
            expect.stringMatching(/"savedAt":\d+/),
            expect.any(Number),
            undefined
        );
    });

    it('stores the tag the miss sent, so a hit can replay it', async () => {
        mockedCache.getCacheValue.mockResolvedValue(undefined);
        const middleware = setCache(60, { keyParameters: [], scopeKey: GUEST_SCOPE });
        const { response } = createResponse();
        await middleware(
            asStub<Request>({ method: 'GET', originalUrl: '/p', query: {}, locale: 'en' }),
            response,
            jest.fn() as NextFunction
        );

        // The controller's `setEtag` wrapper sets the header, then calls the cache's `json`.
        response.setHeader('ETag', '"2.xyz"');
        response.json({ id: 'p1' });

        expect(mockedCache.setCacheValue).toHaveBeenCalledWith(
            expect.any(String),
            expect.stringContaining(String.raw`"etag":"\"2.xyz\""`),
            expect.any(Number),
            undefined
        );
    });

    /**
     * A half-written or hand-edited entry must degrade to "not cached". If the parse failure
     * escaped, one bad key would turn a working endpoint into a 500 until someone noticed and
     * deleted it by hand — and the adapter cannot catch it, since to the adapter the value is
     * bytes it never reads.
     */
    it('treats a corrupt entry as a miss rather than throwing', async () => {
        mockedCache.getCacheValue.mockResolvedValue('{not json');

        const middleware = setCache(60, {
            tags: ['products'],
            keyParameters: [],
            scopeKey: GUEST_SCOPE
        });
        const { response, headers } = createResponse();
        const next = jest.fn() as NextFunction;

        await middleware(
            asStub<Request>({ method: 'GET', originalUrl: '/products', query: {}, locale: 'en' }),
            response,
            next
        );

        expect(headers['cache-status']).toContain('fwd=miss');
        expect(next).toHaveBeenCalledTimes(1);
    });

    /**
     * A Redis outage must reach the global error handler, not hang the request — with no
     * `.catch()`, `getCacheValue` rejecting left `next()` never called and no response ever
     * sent: the request just hangs until its client (or a proxy) times it out.
     */
    it('forwards a Redis failure to next() instead of hanging the request', async () => {
        const redisError = new Error('redis down');
        mockedCache.getCacheValue.mockRejectedValue(redisError);

        const middleware = setCache(60, {
            tags: ['products'],
            keyParameters: [],
            scopeKey: GUEST_SCOPE
        });
        const { response } = createResponse();
        const next = jest.fn() as NextFunction;

        await middleware(
            asStub<Request>({ method: 'GET', originalUrl: '/products', query: {}, locale: 'en' }),
            response,
            next
        );

        expect(next).toHaveBeenCalledWith(redisError);
    });

    it('stores successful uncached responses, keyed with the fixed guest scope', async () => {
        mockedCache.getCacheValue.mockResolvedValue(undefined);

        const middleware = setCache(120, {
            tags: ['products'],
            keyParameters: [],
            scopeKey: GUEST_SCOPE
        });
        const { response, headers } = createResponse();
        const next = jest.fn() as NextFunction;
        const request = asStub<Request>({
            method: 'GET',
            originalUrl: '/products',
            query: {},
            locale: 'en'
        });

        await middleware(request, response, next);

        expect(headers['cache-status']).toContain('fwd=miss');
        expect(next).toHaveBeenCalledTimes(1);

        response.statusCode = 201;
        response.json({ success: true, data: [] });

        // Redis holds the entry past its soft expiry: 120s TTL + min(60, 120)s grace.
        expect(mockedCache.setCacheValue).toHaveBeenCalledWith(
            'GET:/products?:guest:en',
            expect.stringContaining('"status":201,"body":{"success":true,"data":[]}'),
            180,
            ['products']
        );
    });

    it('stores and advertises the clamped TTL, not the declared one', async () => {
        // The dev cap: the route asks for an hour, the ceiling allows 30s.
        setEnvironment({ NODE_REDIS_CACHE_DEV_TTL_MAX: '30' });
        mockedCache.getCacheValue.mockResolvedValue(undefined);

        const middleware = setCache(3600, {
            tags: ['products'],
            keyParameters: [],
            scopeKey: GUEST_SCOPE
        });
        const { response, headers } = createResponse();
        const request = asStub<Request>({
            method: 'GET',
            originalUrl: '/products',
            query: {}
        });

        await middleware(request, response, jest.fn() as NextFunction);

        // The browser must not be told to hold it longer than the server will
        expect(headers['cache-control']).toBe(
            'public, max-age=30, stale-while-revalidate=60, stale-if-error=300'
        );

        response.json({ success: true });

        // Grace is clamped the same way: min(60, 30) = 30, so Redis holds it for 60s total.
        expect(mockedCache.setCacheValue).toHaveBeenCalledWith(
            expect.any(String),
            expect.any(String),
            60,
            ['products']
        );
    });

    /**
     * A caller `scopeKey` shares the guest entry with answers `public, max-age` — the whole point
     * being that the body is the SAME one a guest gets, so a shared/edge cache may hold it too.
     * A caller who sees more (`scopeKey` returns `false`) answers `private, no-cache` instead:
     * that caller's wider answer must never be stored as if it were the generic one, and Redis is
     * bypassed for them entirely (`describe('the cache is bypassed...')` below). Both cases name
     * `Authorization` in `Vary` regardless — an intermediary that ignores `private` must still be
     * told the answer depends on who asked. `Accept-Language` is there for the same reason with a
     * different header: bodies carry translated `message`/`errors` copy, so a cache that does not
     * key on it hands an Italian body to the next English caller of the same URL.
     */
    it.each([
        [
            'shares the guest scope',
            GUEST_SCOPE,
            'public, max-age=30, stale-while-revalidate=60, stale-if-error=300'
        ],
        ['sees more than guest', () => false, 'private, no-cache']
    ])(
        'varies a caller who %s on Authorization and Accept-Language',
        async (_label, scopeKey, cacheControl) => {
            mockedCache.getCacheValue.mockResolvedValue(undefined);

            const middleware = setCache(30, {
                tags: ['products'],
                keyParameters: ['page', 'pageSize'],
                scopeKey
            });
            const { response, headers } = createResponse();
            const request = asStub<Request>({
                method: 'GET',
                originalUrl: '/products?page=1&pageSize=10',
                query: { page: '1', pageSize: '10' }
            });

            await middleware(request, response, jest.fn() as NextFunction);

            expect(headers.vary).toBe('Authorization, Accept-Language');
            expect(headers['cache-control']).toBe(cacheControl);
        }
    );

    /**
     * The server-side twin of the `Vary` guard above: two requests for the same URL, from the
     * same (anonymous) caller, in different languages must not share a Redis entry.
     */
    it('keys the Redis entry by locale, so languages cannot share an entry', async () => {
        mockedCache.getCacheValue.mockResolvedValue(undefined);

        const middleware = setCache(30, {
            tags: ['products'],
            keyParameters: [],
            scopeKey: GUEST_SCOPE
        });

        for (const locale of ['en', 'it'])
            await middleware(
                asStub<Request>({
                    method: 'GET',
                    originalUrl: '/products',
                    query: {},
                    locale
                }),
                createResponse().response,
                jest.fn() as NextFunction
            );

        expect(mockedCache.getCacheValue.mock.calls.map(([key]) => key)).toEqual([
            'GET:/products?:guest:en',
            'GET:/products?:guest:it'
        ]);
    });

    describe('a language-neutral route', () => {
        it('keeps one entry for every language: the key names none', async () => {
            await neutralGet('en');
            await neutralGet('it');

            expect(mockedCache.getCacheValue.mock.calls.map(([key]) => key)).toEqual([
                'GET:/shop?:guest:-',
                'GET:/shop?:guest:-'
            ]);
        });

        it('varies on who asks and on nothing about language', async () => {
            const { headers } = await neutralGet('en');

            expect(headers.vary).toBe('Authorization');
        });

        it('stores the label the controller set, and replays it on a hit', async () => {
            const { response } = await neutralGet('en');
            response.setHeader('Content-Language', 'it');
            response.json({ locale: 'it' });

            const [, stored] = mockedCache.setCacheValue.mock.calls.at(-1) ?? [];
            expect(stored).toContain('"contentLanguage":"it"');

            const hit = await neutralGet('en', stored);
            expect(hit.response.setHeader).toHaveBeenCalledWith('Content-Language', 'it');
        });

        it('stores no label when the controller set none', async () => {
            const { response } = await neutralGet('en');
            response.json({ currency: 'EUR' });

            const [, stored] = mockedCache.setCacheValue.mock.calls.at(-1) ?? [];
            expect(stored).not.toContain('contentLanguage');
        });

        it('leaves a language-bound route as it was: Vary on language, no stored label', async () => {
            mockedCache.getCacheValue.mockResolvedValue(undefined);
            const middleware = setCache(60, { keyParameters: [], scopeKey: GUEST_SCOPE });
            const { response, headers } = createResponse();
            await middleware(
                asStub<Request>({ method: 'GET', originalUrl: '/p', query: {}, locale: 'en' }),
                response,
                jest.fn() as NextFunction
            );
            response.setHeader('Content-Language', 'en');
            response.json({ id: 'p1' });

            expect(headers.vary).toBe('Authorization, Accept-Language');
            const [, stored] = mockedCache.setCacheValue.mock.calls.at(-1) ?? [];
            expect(stored).not.toContain('contentLanguage');
        });

        it('shows its declaration on the middleware, for the route/registry guard', () => {
            const declared = setCache(60, {
                keyParameters: [],
                languageNeutral: true,
                scopeKey: GUEST_SCOPE
            });
            const bound = setCache(60, { keyParameters: [], scopeKey: GUEST_SCOPE });

            expect([declared.languageNeutral, bound.languageNeutral]).toEqual([true, false]);
        });
    });

    describe('environmentCache', () => {
        it('lets anyone keep the answer for a minute, in no language', async () => {
            setEnvironment({ NODE_REDIS_CACHE_DEV_TTL_MAX: '0' });
            mockedCache.getCacheValue.mockResolvedValue(undefined);
            const { response, headers } = createResponse();

            await environmentCache(
                asStub<Request>({ method: 'GET', originalUrl: '/shop', query: {}, locale: 'it' }),
                response,
                jest.fn() as NextFunction
            );

            expect(headers['cache-control']).toMatch(/^public, max-age=60,/);
            expect(headers.vary).toBe('Authorization');
            expect(mockedCache.getCacheValue).toHaveBeenCalledWith('GET:/shop?:guest:-');
            expect(environmentCache.cachePolicy).toBe('max-age: 60');
        });
    });

    it('files an entry under the tags its route derives from the request', async () => {
        mockedCache.getCacheValue.mockResolvedValue(undefined);
        const middleware = setCache(60, {
            tags: (request) => [`locale:${String(request.params.locale)}`],
            keyParameters: [],
            scopeKey: GUEST_SCOPE
        });
        const { response } = createResponse();
        await middleware(
            asStub<Request>({
                method: 'GET',
                originalUrl: '/locales/it',
                query: {},
                params: { locale: 'it' },
                locale: 'en'
            }),
            response,
            jest.fn() as NextFunction
        );
        response.json({ tag: 'it' });

        expect(mockedCache.setCacheValue).toHaveBeenCalledWith(
            expect.any(String),
            expect.any(String),
            expect.any(Number),
            ['locale:it']
        );
    });

    /**
     * The cache key is built from the DECLARED parameters, not from `request.originalUrl`.
     *
     * Keying on the raw URL made the key depend on how a request was written rather than on what
     * it asked for. The first case below is what that cost in ordinary traffic — query-string
     * order is not stable across HTTP clients, so the same request arrived under two keys and
     * paid for a second Mongo query behind the second one.
     */
    describe('cache key', () => {
        it('gives two orderings of the same request one key', async () => {
            const declared = ['page', 'pageSize'];

            expect(await keyFor({ page: '1', pageSize: '10' }, declared)).toBe(
                await keyFor({ pageSize: '10', page: '1' }, declared)
            );
        });

        it('ignores a parameter nobody declared', async () => {
            expect(await keyFor({ page: '1', junk: 'a' }, ['page'])).toBe(
                await keyFor({ page: '1', junk: 'b' }, ['page'])
            );
            expect(await keyFor({ junk: 'a' }, ['page'])).toBe(await keyFor({}, ['page']));
        });

        /**
         * The point of the declaration: a parameter that changes the answer must change the key,
         * or two different searches share one cached response.
         */
        it('separates requests that differ in a declared parameter', async () => {
            expect(await keyFor({ page: '1' }, ['page'])).not.toBe(
                await keyFor({ page: '2' }, ['page'])
            );
        });

        // `?tag=a&tag=b` arrives as an array, and must not collide with the single value 'a,b'.
        it('distinguishes a repeated parameter from a single one', async () => {
            expect(await keyFor({ tag: ['a', 'b'] }, ['tag'])).not.toBe(
                await keyFor({ tag: 'a,b' }, ['tag'])
            );
        });

        /**
         * `?id=a&id=b` and `?id=b&id=a` are one question — unsorted, they would mint two cache
         * entries for it. The controller never sees this: a HIT answers straight from here.
         */
        it('gives two orderings of an array parameter one key', async () => {
            expect(await keyFor({ id: ['a', 'b'] }, ['id'])).toBe(
                await keyFor({ id: ['b', 'a'] }, ['id'])
            );
        });

        /**
         * Absent is not the same request as present-but-blank: the schemas treat them alike, but
         * the key does not assume that on their behalf.
         */
        it('distinguishes an absent parameter from a blank one', async () => {
            expect(await keyFor({}, ['page'])).not.toBe(await keyFor({ page: '' }, ['page']));
        });

        // The path is still the whole identity of a path-only route.
        it('keeps different paths apart when no parameter is declared', async () => {
            expect(await keyFor({}, [], '/products/abc')).not.toBe(
                await keyFor({}, [], '/products/def')
            );
        });

        // A 90 kB value must not become a 90 kB Redis key (stored twice, once in the tag index).
        it('hashes the parameters, so the key is a fixed size whatever the input', async () => {
            const key = await keyFor({ title: 'x'.repeat(90_000) }, ['title']);

            expect(key).toMatch(/^GET:\/products\?[0-9a-f]{64}:guest:en$/);
        });

        /**
         * Walking `[[[…]]]` is what once threw a RangeError out of the key builder; now it is
         * simply not a cacheable question.
         */
        it('skips the cache for a value that is not a scalar or an array of scalars', async () => {
            mockedCache.getCacheValue.mockClear();
            const next = jest.fn() as NextFunction;
            const nested = JSON.parse(`${'['.repeat(40_000)}1${']'.repeat(40_000)}`) as unknown;
            const middleware = setCache(60, {
                tags: ['products'],
                keyParameters: ['title'],
                scopeKey: GUEST_SCOPE
            });

            await middleware(
                asStub<Request>({
                    method: 'GET',
                    originalUrl: '/products',
                    query: { title: nested },
                    locale: 'en'
                }),
                createResponse().response,
                next
            );

            expect(mockedCache.getCacheValue).not.toHaveBeenCalled();
            expect(next).toHaveBeenCalledWith();
        });

        it('skips the cache for an object where a scalar belongs', async () => {
            mockedCache.getCacheValue.mockClear();
            const next = jest.fn() as NextFunction;
            const middleware = setCache(60, {
                tags: ['products'],
                keyParameters: ['title'],
                scopeKey: GUEST_SCOPE
            });

            await middleware(
                asStub<Request>({
                    method: 'GET',
                    originalUrl: '/products',
                    query: { title: { $ne: 'x' } },
                    locale: 'en'
                }),
                createResponse().response,
                next
            );

            expect(mockedCache.getCacheValue).not.toHaveBeenCalled();
            expect(next).toHaveBeenCalledWith();
        });

        /**
         * `in` walks the prototype chain, so this would otherwise count as present on every
         * request and put `toString=undefined` into every key.
         */
        it('does not mistake an inherited property for a supplied parameter', async () => {
            expect(await keyFor({}, ['toString'])).toBe(await keyFor({}, []));
        });
    });

    /**
     * With `keyValues` the key is built from what the controller will validate, so two spellings of
     * one question share an entry and a request the controller would refuse never gets one.
     */
    describe('cache key from parsed values', () => {
        it('gives every spelling of one number one key', async () => {
            const canonical = await parsedKeyFor({ minPrice: '0' });

            expect(await parsedKeyFor({ minPrice: '0'.repeat(500) })).toBe(canonical);
            expect(await parsedKeyFor({ minPrice: '0e0' })).toBe(canonical);
            expect(await parsedKeyFor({ minPrice: '0x0' })).toBe(canonical);
        });

        it('never looks the cache up for a request the parser refuses', async () => {
            await expect(parsedKeyFor({ minPrice: 'abc' })).resolves.toBeUndefined();
        });

        it('keeps the order of a parameter declared as ordered, and sorts any other array', async () => {
            expect(
                await parsedKeyFor(
                    {},
                    { keyValues: sortedBy(['price', 'title']), ordered: ['sort'] }
                )
            ).not.toBe(
                await parsedKeyFor(
                    {},
                    { keyValues: sortedBy(['title', 'price']), ordered: ['sort'] }
                )
            );
            expect(await parsedKeyFor({}, { keyValues: sortedBy(['price', 'title']) })).toBe(
                await parsedKeyFor({}, { keyValues: sortedBy(['title', 'price']) })
            );
        });
    });

    /**
     * The four searches are one question with two spellings. `keyAs` is what says so, and these
     * are the properties that make saying so safe.
     */
    describe('a search cached under a shared identity', () => {
        const declared = ['page', 'pageSize', 'text'];

        /**
         * The whole point: whichever spelling asks first pays for the Mongo query, and the other
         * is served from that entry.
         */
        it('gives the query and body spellings of one search the same key', async () => {
            expect(await bodyKeyFor({ page: '1', text: 'x' }, declared)).toBe(
                await sharedQueryKeyFor({ page: '1', text: 'x' }, declared)
            );
        });

        /**
         * A query string carries `1` as the string '1'; a JSON body carries the number. Without
         * normalisation the two spell the same request differently and never share an entry.
         */
        it('reads a JSON number and a query string as the same value', async () => {
            expect(await bodyKeyFor({ page: 1 }, declared)).toBe(
                await sharedQueryKeyFor({ page: '1' }, declared)
            );
        });

        /**
         * The allowlist is the whole defence: without it any caller mints an unbounded number of
         * entries by adding a field the endpoint never reads.
         */
        it('ignores a body field nobody declared', async () => {
            expect(await bodyKeyFor({ page: '1', junk: 'a' }, declared)).toBe(
                await bodyKeyFor({ page: '1', junk: 'b' }, declared)
            );
        });

        // Everything the query form separates, the body form must separate too.
        it('separates bodies that differ in a declared parameter', async () => {
            expect(await bodyKeyFor({ text: 'a' }, declared)).not.toBe(
                await bodyKeyFor({ text: 'b' }, declared)
            );
        });

        /**
         * `readInput`'s `search` surface reads body before query. The key has to agree, or it
         * answers a request the controller is not about to serve.
         */
        it('prefers the body over the query, as the search surface does', async () => {
            mockedCache.getCacheValue.mockResolvedValue(undefined);
            const middleware = setCache(60, {
                tags: ['products'],
                keyParameters: declared,
                keyAs: 'products:search',
                scopeKey: GUEST_SCOPE
            });
            await middleware(
                asStub<Request>({
                    method: 'POST',
                    originalUrl: '/products/search',
                    query: { text: 'from-query' },
                    body: { text: 'from-body' },
                    locale: 'en'
                }),
                createResponse().response,
                jest.fn() as NextFunction
            );
            const key = mockedCache.getCacheValue.mock.calls.at(-1)?.[0];

            expect(key).toBe(await bodyKeyFor({ text: 'from-body' }, declared));
        });

        /**
         * Two different searches sharing an entry is the bug this whole declaration exists to
         * prevent; a shared identity must not reintroduce it across resources.
         */
        it('keeps two resources apart even when their parameters match', async () => {
            expect(await bodyKeyFor({ page: '1' }, declared, 'products:search')).not.toBe(
                await bodyKeyFor({ page: '1' }, declared, 'orders:search')
            );
        });

        // A POST response is not browser-cacheable under RFC 9110, whatever Redis does with it.
        it('tells the browser not to store the POST it is caching server-side', async () => {
            mockedCache.getCacheValue.mockResolvedValue(undefined);
            const { response, headers } = createResponse();
            const middleware = setCache(60, {
                tags: ['products'],
                keyParameters: [],
                keyAs: 'products:search',
                scopeKey: GUEST_SCOPE
            });

            await middleware(
                asStub<Request>({
                    method: 'POST',
                    originalUrl: '/products/search',
                    query: {},
                    body: {},
                    locale: 'en'
                }),
                response,
                jest.fn() as NextFunction
            );

            expect(headers['cache-control']).toBe('no-store');
            expect(mockedCache.getCacheValue).toHaveBeenCalled();
        });

        /**
         * Without the identity a POST would key on `POST:/path` and cache whatever mounted this
         * next — a write included. Requiring it makes caching a POST an explicit claim.
         */
        it('refuses to cache a POST that declared no shared identity', async () => {
            const middleware = setCache(60, {
                tags: ['products'],
                keyParameters: [],
                scopeKey: GUEST_SCOPE
            });
            const next = jest.fn() as NextFunction;

            await middleware(
                asStub<Request>({
                    method: 'POST',
                    originalUrl: '/products',
                    query: {},
                    body: {},
                    locale: 'en'
                }),
                createResponse().response,
                next
            );

            expect(next).toHaveBeenCalledTimes(1);
            expect(mockedCache.getCacheValue).not.toHaveBeenCalled();
        });

        // A route with a cached POST twin declares `browserRevalidate` once; the POST still says no-store.
        it('ignores browserRevalidate on a POST: the answer stays no-store', async () => {
            const middleware = setCache(60, {
                tags: ['products'],
                keyParameters: [],
                keyAs: 'products:search',
                browserRevalidate: true,
                scopeKey: GUEST_SCOPE
            });
            const { response, headers } = createResponse();

            await middleware(
                asStub<Request>({
                    method: 'POST',
                    originalUrl: '/products/search',
                    query: {},
                    body: {},
                    locale: 'en'
                }),
                response,
                jest.fn() as NextFunction
            );

            expect(headers['cache-control']).toBe('no-store');
        });
    });

    it('skips caching entirely when the TTL resolves to zero', async () => {
        const middleware = setCache(0, {
            tags: ['products'],
            keyParameters: [],
            scopeKey: GUEST_SCOPE
        });
        const { response } = createResponse();
        const next = jest.fn() as NextFunction;
        const request = asStub<Request>({
            method: 'GET',
            originalUrl: '/products',
            query: {}
        });

        await middleware(request, response, next);

        expect(next).toHaveBeenCalledTimes(1);
        expect(mockedCache.getCacheValue).not.toHaveBeenCalled();
    });

    it('refuses to run on a response noStore already marked no-store', () => {
        const { response, headers } = createResponse();
        noStore(asStub<Request>({ headers: {} }), response, jest.fn() as NextFunction);

        const middleware = setCache(3600, {
            tags: ['products'],
            keyParameters: [],
            scopeKey: GUEST_SCOPE
        });
        const request = asStub<Request>({ method: 'GET', originalUrl: '/account', query: {} });

        expect(() => middleware(request, response, jest.fn() as NextFunction)).toThrow(/noStore/);

        /**
         * The header noStore set must survive unreplaced — this is the bug the guard exists to
         * stop: unchecked, setCache would call response.set('Cache-Control', …) right here.
         */
        expect(headers['cache-control']).toBe('no-store');
        expect(mockedCache.getCacheValue).not.toHaveBeenCalled();
    });

    /**
     * A caller `scopeKey` says sees more than the shared answer (an admin viewing inactive rows a
     * guest never does) must never touch Redis for this request — not read from it, in case a
     * wider answer got in under the shared key some other way, and not write to it, since that
     * would put the wider answer there.
     */
    describe('scopeKey bypass', () => {
        it('never reads from Redis for a caller scopeKey says sees more', async () => {
            const middleware = setCache(60, {
                tags: ['products'],
                keyParameters: [],
                scopeKey: () => false
            });
            const next = jest.fn() as NextFunction;

            await middleware(
                asStub<Request>({
                    method: 'GET',
                    originalUrl: '/products',
                    query: {},
                    locale: 'en'
                }),
                createResponse().response,
                next
            );

            expect(mockedCache.getCacheValue).not.toHaveBeenCalled();
            expect(next).toHaveBeenCalledTimes(1);
        });

        it('never writes to Redis for that same caller either', async () => {
            const middleware = setCache(60, {
                tags: ['products'],
                keyParameters: [],
                scopeKey: () => false
            });
            const { response } = createResponse();

            await middleware(
                asStub<Request>({
                    method: 'GET',
                    originalUrl: '/products',
                    query: {},
                    locale: 'en'
                }),
                response,
                jest.fn() as NextFunction
            );

            response.statusCode = 200;
            response.json({ success: true });

            expect(mockedCache.setCacheValue).not.toHaveBeenCalled();
        });

        it('answers private, no-cache instead of the shared entry headers', async () => {
            const middleware = setCache(60, {
                tags: ['products'],
                keyParameters: [],
                scopeKey: () => false
            });
            const { response, headers } = createResponse();

            await middleware(
                asStub<Request>({
                    method: 'GET',
                    originalUrl: '/products',
                    query: {},
                    locale: 'en'
                }),
                response,
                jest.fn() as NextFunction
            );

            expect(headers['cache-control']).toBe('private, no-cache');
        });
    });

    describe('a response that already sets a cookie', () => {
        it('is private, no-cache and never touches Redis', async () => {
            const headers = await runWithCookie(true);

            expect(headers['cache-control']).toBe('private, no-cache');
            expect(mockedCache.getCacheValue).not.toHaveBeenCalled();
            expect(mockedCache.setCacheValue).not.toHaveBeenCalled();
        });

        it('is still shared when no cookie is set', async () => {
            const headers = await runWithCookie(false);

            expect(headers['cache-control']).toMatch(/^public, max-age=60/);
        });
    });
});

/**
 * Refresh-ahead: past the soft `staleAt`, exactly one caller rebuilds and everyone else keeps
 * reading their own stale body — the pattern the module doc calls "serve the old value, let
 * exactly one caller rebuild it". `HIT`/`MISS` above already cover "nothing has expired yet" and
 * "nothing is cached at all"; what is new here is the branch in between.
 */
describe('refresh-ahead (stale-while-revalidate)', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        setEnvironment({ NODE_REDIS_CACHE_DEV_TTL_MAX: '0' });
    });

    it('serves a HIT without attempting a claim while still within the soft TTL', async () => {
        mockedCache.getCacheValue.mockResolvedValue(freshEnvelope({ ok: true }));
        const { response, headers } = createResponse();

        await setCache(60, { tags: ['products'], keyParameters: [], scopeKey: GUEST_SCOPE })(
            staleGetRequest(),
            response,
            jest.fn() as NextFunction
        );

        expect(headers['cache-status']).toMatch(/; hit; ttl=\d+/);
        expect(mockedCache.claimCacheRefresh).not.toHaveBeenCalled();
        expect(response.json).toHaveBeenCalledWith({ ok: true });
    });

    it('claims the rebuild and runs the controller when the claim is won', async () => {
        mockedCache.getCacheValue.mockResolvedValue(staleEnvelope({ old: true }));
        mockedCache.claimCacheRefresh.mockResolvedValue(true);
        const { response, headers } = createResponse();
        const next = jest.fn() as NextFunction;

        await setCache(60, { tags: ['products'], keyParameters: [], scopeKey: GUEST_SCOPE })(
            staleGetRequest(),
            response,
            next
        );

        // The claim window is the grace window: min(60, 60) = 60.
        expect(mockedCache.claimCacheRefresh).toHaveBeenCalledWith(expect.any(String), 60);
        expect(headers['cache-status']).toContain('fwd=stale');
        expect(next).toHaveBeenCalledTimes(1);

        /**
         * The claimer answers with a FRESH body — nobody, including this caller, ever receives
         * the stale one once a rebuild has been claimed.
         */
        response.statusCode = 200;
        response.json({ fresh: true });

        expect(mockedCache.setCacheValue).toHaveBeenCalledWith(
            expect.any(String),
            expect.stringContaining('"fresh":true'),
            120,
            ['products']
        );
    });

    it('serves the stale body from its own key when the claim is lost', async () => {
        mockedCache.getCacheValue.mockResolvedValue(staleEnvelope({ old: true }));
        mockedCache.claimCacheRefresh.mockResolvedValue(false);
        const { response, headers } = createResponse();
        const next = jest.fn() as NextFunction;

        await setCache(60, { tags: ['products'], keyParameters: [], scopeKey: GUEST_SCOPE })(
            staleGetRequest(),
            response,
            next
        );

        expect(headers['cache-status']).toMatch(/; hit; ttl=-\d+/);
        expect(next).not.toHaveBeenCalled();
        expect(response.json).toHaveBeenCalledWith({ old: true });
        expect(mockedCache.setCacheValue).not.toHaveBeenCalled();
    });

    /**
     * No stale body survives past Redis' own TTL (`ttl + grace`) — nothing left to serve, so a
     * hard expiry is indistinguishable from a key that was never written.
     */
    it('falls through to MISS when the entry is hard-expired', async () => {
        mockedCache.getCacheValue.mockResolvedValue(undefined);
        const { response, headers } = createResponse();
        const next = jest.fn() as NextFunction;

        await setCache(60, { tags: ['products'], keyParameters: [], scopeKey: GUEST_SCOPE })(
            staleGetRequest(),
            response,
            next
        );

        expect(headers['cache-status']).toContain('fwd=miss');
        expect(mockedCache.claimCacheRefresh).not.toHaveBeenCalled();
        expect(next).toHaveBeenCalledTimes(1);
    });

    /**
     * A fixed 60s grace would hand back most of what the dev TTL ceiling just took — an
     * out-of-band write's stale answer would then survive almost as long as production's full
     * hour, rather than the few seconds the ceiling promises.
     */
    it('clamps the grace window to the resolved TTL outside production', async () => {
        setEnvironment({ NODE_REDIS_CACHE_DEV_TTL_MAX: '10' });
        mockedCache.getCacheValue.mockResolvedValue(undefined);
        const { response } = createResponse();

        await setCache(3600, { tags: ['products'], keyParameters: [], scopeKey: GUEST_SCOPE })(
            staleGetRequest(),
            response,
            jest.fn() as NextFunction
        );

        response.statusCode = 200;
        response.json({ ok: true });

        // ttl clamped to 10, grace clamped to min(60, 10) = 10 → Redis TTL 10 + 10 = 20.
        expect(mockedCache.setCacheValue).toHaveBeenCalledWith(
            expect.any(String),
            expect.any(String),
            20,
            ['products']
        );
    });

    it('advertises the fixed stale-while-revalidate and stale-if-error windows', async () => {
        mockedCache.getCacheValue.mockResolvedValue(undefined);
        const { response, headers } = createResponse();

        await setCache(60, { tags: ['products'], keyParameters: [], scopeKey: GUEST_SCOPE })(
            staleGetRequest(),
            response,
            jest.fn() as NextFunction
        );

        expect(headers['cache-control']).toBe(
            'public, max-age=60, stale-while-revalidate=60, stale-if-error=300'
        );
    });

    it('counts every outcome under its own label', async () => {
        const incSpy = jest.spyOn(cacheRequestsTotal, 'inc');

        mockedCache.getCacheValue.mockResolvedValue(freshEnvelope({}));
        await setCache(60, { tags: ['products'], keyParameters: [], scopeKey: GUEST_SCOPE })(
            staleGetRequest(),
            createResponse().response,
            jest.fn() as NextFunction
        );
        expect(incSpy).toHaveBeenCalledWith({ result: 'hit' });

        mockedCache.getCacheValue.mockResolvedValue(undefined);
        await setCache(60, { tags: ['products'], keyParameters: [], scopeKey: GUEST_SCOPE })(
            staleGetRequest(),
            createResponse().response,
            jest.fn() as NextFunction
        );
        expect(incSpy).toHaveBeenCalledWith({ result: 'miss' });

        mockedCache.getCacheValue.mockResolvedValue(staleEnvelope({}));
        mockedCache.claimCacheRefresh.mockResolvedValue(true);
        await setCache(60, { tags: ['products'], keyParameters: [], scopeKey: GUEST_SCOPE })(
            staleGetRequest(),
            createResponse().response,
            jest.fn() as NextFunction
        );
        expect(incSpy).toHaveBeenCalledWith({ result: 'refresh' });

        mockedCache.claimCacheRefresh.mockResolvedValue(false);
        await setCache(60, { tags: ['products'], keyParameters: [], scopeKey: GUEST_SCOPE })(
            staleGetRequest(),
            createResponse().response,
            jest.fn() as NextFunction
        );
        expect(incSpy).toHaveBeenCalledWith({ result: 'stale' });
    });
});

/** A GET for the products list, in the draft language a preview asks for. */
const getRequest = (headers: Record<string, string> = {}) =>
    asStub<Request>({
        method: 'GET',
        originalUrl: '/products',
        query: {},
        locale: 'de',
        headers
    });

describe('a draft preview', () => {
    it('wins over a scopeKey that says the caller shares the visitors entry: no read, private, no-store', async () => {
        const { response, headers } = createResponse();
        const request = getRequest();
        markDraftPreview(response);
        const next = jest.fn() as NextFunction;

        await setCache(60, { tags: ['products'], keyParameters: [], scopeKey: GUEST_SCOPE })(
            request,
            response,
            next
        );

        expect(mockedCache.getCacheValue).not.toHaveBeenCalled();
        expect(headers['cache-control']).toBe('private, no-store');
        expect(next).toHaveBeenCalledTimes(1);
    });

    it('says no-store on a POST too, and never writes what it answers', async () => {
        const { response, headers } = createResponse();
        const request = asStub<Request>({
            method: 'POST',
            originalUrl: '/products/search',
            query: {},
            locale: 'de',
            headers: {}
        });
        markDraftPreview(response);

        await setCache(60, {
            tags: ['products'],
            keyParameters: [],
            keyAs: 'products:search',
            scopeKey: GUEST_SCOPE
        })(request, response, jest.fn() as NextFunction);
        response.statusCode = 200;
        response.json({ title: 'Hundekorb' });

        expect(headers['cache-control']).toBe('private, no-store');
        expect(mockedCache.getCacheValue).not.toHaveBeenCalled();
        expect(mockedCache.setCacheValue).not.toHaveBeenCalled();
    });

    it('refuses to write when the flag is set after the cache armed itself', async () => {
        const { response } = createResponse();
        mockedCache.getCacheValue.mockResolvedValue(undefined);

        await setCache(60, { tags: ['products'], keyParameters: [], scopeKey: GUEST_SCOPE })(
            getRequest(),
            response,
            jest.fn() as NextFunction
        );
        response.locals.draftPreview = true;
        response.statusCode = 200;
        response.json({ title: 'Hundekorb' });

        expect(mockedCache.setCacheValue).not.toHaveBeenCalled();
    });

    it('leaves privateNoCache from downgrading it to no-cache', () => {
        const { response, headers } = createResponse();
        markDraftPreview(response);

        privateNoCache(asStub<Request>({ headers: {} }), response, jest.fn() as NextFunction);

        expect(headers['cache-control']).toBe('private, no-store');
    });
});

describe('publicNoCache', () => {
    it('lets a shared cache keep the answer and makes a browser ask first', () => {
        const { response, headers } = createResponse();
        const next = jest.fn();

        publicNoCache(asStub<Request>({ headers: {} }), response, next as NextFunction);

        expect(headers['cache-control']).toBe('public, no-cache');
        expect(next).toHaveBeenCalledTimes(1);
    });

    it('varies on who is asking, and on nothing else', () => {
        const { response, headers } = createResponse();

        publicNoCache(asStub<Request>({ headers: {} }), response, jest.fn() as NextFunction);

        expect(headers.vary).toBe('Authorization');
    });

    it('never reaches Redis: the module that owns the answer stores it', () => {
        const { response } = createResponse();

        publicNoCache(asStub<Request>({ headers: {} }), response, jest.fn() as NextFunction);

        expect(mockedCache.getCacheValue).not.toHaveBeenCalled();
        expect(mockedCache.setCacheValue).not.toHaveBeenCalled();
    });
});

describe('noStore', () => {
    it('forbids every cache from storing the response', () => {
        const { response, headers } = createResponse();

        noStore(asStub<Request>({ headers: {} }), response, jest.fn() as NextFunction);

        expect(headers['cache-control']).toBe('no-store');
    });

    it('marks the response so setCache can refuse to run on top of it', () => {
        const { response } = createResponse();

        noStore(asStub<Request>({ headers: {} }), response, jest.fn() as NextFunction);

        expect(response.locals.noStore).toBe(true);
    });

    it('leaves the conditional headers for Express to evaluate (RFC 9110 §13.1.2)', () => {
        const { response } = createResponse();
        const headers: Record<string, string> = {
            'if-none-match': '"abc"',
            'if-modified-since': 'Wed, 21 Oct 2015 07:28:00 GMT'
        };

        noStore(asStub<Request>({ headers }), response, jest.fn() as NextFunction);

        expect(headers['if-none-match']).toBe('"abc"');
        expect(headers['if-modified-since']).toBe('Wed, 21 Oct 2015 07:28:00 GMT');
    });

    it('calls next', () => {
        const { response } = createResponse();
        const next = jest.fn() as NextFunction;

        noStore(asStub<Request>({ headers: {} }), response, next);

        expect(next).toHaveBeenCalledTimes(1);
    });
});

// ─── The TTL policy ──────────────────────────────────────────────────────────
/**
 * Cache invalidation only fires for writes that go through the API, so anything writing straight
 * to Mongo (`scenario:apply`, a `scripts/ops/` script, `mongosh`) leaves stale answers behind until they expire.
 * Outside production the declared TTL is clamped so that window is seconds, not an hour.
 *
 * `resolveCacheTtl` reads `process.env` on every call, so no re-import is needed between cases —
 * but NODE_ENV has to be restored, since jest sets it to 'test' globally.
 */
describe('resolveCacheTtl', () => {
    it('leaves the declared TTL alone in production', () => {
        setEnvironment({ NODE_ENV: 'production' });

        expect(resolveCacheTtl(3600)).toBe(3600);
    });

    it('leaves the declared TTL alone when NODE_ENV is unset, like any server', () => {
        setEnvironment({ NODE_ENV: undefined });

        expect(resolveCacheTtl(3600)).toBe(3600);
    });

    it('clamps long TTLs to the 30s default outside production', () => {
        setEnvironment({ NODE_ENV: 'development' });
        setEnvironment({ NODE_REDIS_CACHE_DEV_TTL_MAX: undefined });

        expect(resolveCacheTtl(3600)).toBe(30);
    });

    it('leaves TTLs already below the ceiling untouched', () => {
        setEnvironment({ NODE_ENV: 'development' });
        setEnvironment({ NODE_REDIS_CACHE_DEV_TTL_MAX: undefined });

        expect(resolveCacheTtl(10)).toBe(10);
    });

    it('honours a custom ceiling', () => {
        setEnvironment({ NODE_ENV: 'development' });
        setEnvironment({ NODE_REDIS_CACHE_DEV_TTL_MAX: '5' });

        expect(resolveCacheTtl(3600)).toBe(5);
    });

    it('treats 0 as "no cap" rather than "never cache"', () => {
        setEnvironment({ NODE_ENV: 'development' });
        setEnvironment({ NODE_REDIS_CACHE_DEV_TTL_MAX: '0' });

        expect(resolveCacheTtl(3600)).toBe(3600);
    });

    it('takes the default for a blank ceiling, which is an unset one', () => {
        setEnvironment({ NODE_ENV: 'development' });
        setEnvironment({ NODE_REDIS_CACHE_DEV_TTL_MAX: '' });

        expect(resolveCacheTtl(3600)).toBe(30);
    });

    it.each(['not-a-number', '-1'])('refuses %p as a ceiling instead of guessing', (value) => {
        setEnvironment({ NODE_ENV: 'development' });
        setEnvironment({ NODE_REDIS_CACHE_DEV_TTL_MAX: value });

        expect(() => resolveCacheTtl(3600)).toThrow(/NODE_REDIS_CACHE_DEV_TTL_MAX/);
    });
});

// ─── The size gate ───────────────────────────────────────────────────────────
/** A response body whose serialized form is comfortably above the given byte count. */
const bodyOfAtLeast = (bytes: number) => ({ items: 'x'.repeat(bytes) });

/**
 * A cache turns a cheap request into long-lived server state, which is a different risk from
 * simply answering it. `GET /products` is public, its entries live for an hour, and the key
 * carries the full URL — so without a bound on entry size an unauthenticated caller can mint a
 * distinct multi-megabyte entry per query string and keep every one of them resident. The page
 * size limit bounds this in practice; this guard is what makes it true regardless of which
 * endpoint is writing, and of whether that endpoint's own bounds are ever loosened.
 */
describe('the per-entry size limit', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        setEnvironment({ NODE_REDIS_CACHE_DEV_TTL_MAX: '0' });
    });

    it('stores a response within the limit', async () => {
        await storeThrough({ items: [] });

        expect(mockedCache.setCacheValue).toHaveBeenCalledTimes(1);
    });

    it('skips a response above the limit instead of storing it', async () => {
        await storeThrough(bodyOfAtLeast(300 * 1024));

        expect(mockedCache.setCacheValue).not.toHaveBeenCalled();
    });

    /**
     * Measured against the bytes that would actually be written: a body of multi-byte characters
     * is larger than its length in code units suggests.
     */
    it('measures bytes, not string length', async () => {
        setEnvironment({ NODE_REDIS_CACHE_MAX_BYTES: '100' });

        await storeThrough({ items: '€'.repeat(40) });

        expect(mockedCache.setCacheValue).not.toHaveBeenCalled();
    });

    it('honours a custom limit', async () => {
        setEnvironment({ NODE_REDIS_CACHE_MAX_BYTES: String(1024 * 1024) });

        await storeThrough(bodyOfAtLeast(300 * 1024));

        expect(mockedCache.setCacheValue).toHaveBeenCalledTimes(1);
    });

    /**
     * Skipping is a lost optimisation, not a failure: the caller has already been served, and the
     * response still goes out.
     */
    it('still answers the request it refused to cache', async () => {
        mockedCache.getCacheValue.mockResolvedValue(undefined);
        const middleware = setCache(60, {
            tags: ['products'],
            keyParameters: [],
            scopeKey: GUEST_SCOPE
        });
        const { response } = createResponse();
        /**
         * Held before the middleware runs: `setCache` replaces `response.json` with the wrapper
         * that writes to the cache, and the wrapper is what must still reach this one.
         */
        const sendJson = response.json;

        await middleware(
            asStub<Request>({ method: 'GET', originalUrl: '/products', query: {}, locale: 'en' }),
            response,
            jest.fn() as NextFunction
        );

        const body = bodyOfAtLeast(300 * 1024);
        response.json(body);

        expect(sendJson).toHaveBeenCalledWith(body);
    });
});

/**
 * `invalidateCacheTagsLogged` itself — the reachable/unreachable split, the metric and the log
 * line — lives in `adapters/cache.ts`: it is cache-adapter business, shared with the image digest
 * worker, not something specific to this middleware. What is left to pin here is this
 * middleware's own job: call it after a successful write, skip it after a failed one.
 */
describe('invalidateCache', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        mockedCache.invalidateCacheTagsLogged.mockResolvedValue(undefined);
    });

    it('invalidates tags after successful responses finish', async () => {
        const middleware = invalidateCache(['orders']);
        const { response, listeners } = createResponse();
        const next = jest.fn() as NextFunction;

        middleware(asStub<Request>({}), response, next);

        expect(next).toHaveBeenCalledTimes(1);

        response.statusCode = 204;
        listeners.get('finish')?.();

        // flush microtasks so .then() chain runs
        await Promise.resolve();

        expect(mockedCache.invalidateCacheTagsLogged).toHaveBeenCalledWith(['orders']);
    });

    it('clears the tags derived from the write itself', async () => {
        const middleware = invalidateCache((request) => [
            `locale:${String(request.params.locale)}`
        ]);
        const { response, listeners } = createResponse();

        middleware(
            asStub<Request>({ params: { locale: 'pt' } }),
            response,
            jest.fn() as NextFunction
        );
        response.statusCode = 200;
        listeners.get('finish')?.();
        await Promise.resolve();

        expect(mockedCache.invalidateCacheTagsLogged).toHaveBeenCalledWith(['locale:pt']);
    });

    it('skips invalidation for failed responses', () => {
        const middleware = invalidateCache(['orders']);
        const { response, listeners } = createResponse();

        middleware(asStub<Request>({}), response, jest.fn() as NextFunction);

        response.statusCode = 500;
        listeners.get('finish')?.();

        expect(mockedCache.invalidateCacheTagsLogged).not.toHaveBeenCalled();
    });
});
