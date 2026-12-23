/**
 * Request input.
 *
 * `readInput` is small enough to look self-evident and is reached by every controller, which is
 * the combination that leaves a crash in it — the integration and contract suites exercise it
 * without ever asking it a question of their own.
 *
 * The cases cover each rule the declaration encodes: the precedence chain, the undefined-key
 * pass, the multipart-only transport rule, the no-defaulting rule, and the "no body at all" path
 * — express 5 leaves `request.body` **undefined** when a request carries none (express 4
 * defaulted it to `{}`), so a body-less `DELETE /cart/:productId` is a 500 waiting to happen.
 */
import { asStub } from '@tests/stub';
import type { Request } from 'express';
import { asCustomer } from '../../../support/callers';
import { callerInScope } from '@kernel/permissions';
import {
    callerContextOf,
    parseFormBoolean,
    parseFormCsvList,
    readInput
} from '@infrastructure/http/request';

/** A valid 24-hex ObjectId, used wherever the format has to pass. */
const OBJECT_ID = '65dc8a99604c307b702b5ccc';

/** The content type of a JSON body. */
const JSON_TYPE = 'application/json';

/** The content type of a multipart form. */
const FORM_TYPE = 'multipart/form-data';

/**
 * Minimal express Request stand-in: params, query, body AND the content type, which is what
 * `readInput` consults before decoding. `is()` answers the way express does — the matched type
 * when the Content-Type matches, `false` when it does not, and `null` when there is no body at
 * all, which is how an omitted `contentType` is expressed.
 */
const makeRequest = (
    overrides: {
        params?: Record<string, unknown>;
        body?: unknown;
        query?: unknown;
        contentType?: string;
    } = {}
) =>
    asStub<Request>({
        params: overrides.params ?? {},
        body: overrides.body,
        query: overrides.query ?? {},
        is: (type: string) =>
            overrides.contentType === undefined
                ? null
                : overrides.contentType === type
                  ? type
                  : false
    });

describe('readInput', () => {
    describe('precedence', () => {
        /**
         * Every surface, against a request carrying the same key in all three sources.
         *
         * Pinning all four together, rather than as ad-hoc `sources` arrays per test, is what
         * makes the precedence rule reviewable: it is a property of the surface rather than of
         * whichever array a controller passes, so the thing worth asserting is which source each
         * surface lets win.
         */
        it.each([
            ['search', 'body'],
            ['write', 'params'],
            ['delete', 'params'],
            ['path', 'params']
        ] as const)('%s resolves to the %s value', (surface, winner) => {
            const request = makeRequest({
                params: { text: 'params' },
                body: { text: 'body' },
                query: { text: 'query' },
                contentType: JSON_TYPE
            });

            expect(readInput(request, { surface }).text).toBe(winner);
        });

        it('reads the lower-precedence source when the higher one is absent', () => {
            /**
             * `write` is params-then-body: the ordering only shows when both are populated, so the
             * fallback needs its own case or a reversed precedence would still pass above.
             */
            const request = makeRequest({ body: { text: 'body' }, contentType: JSON_TYPE });

            expect(readInput(request, { surface: 'write' }).text).toBe('body');
        });

        it('keeps keys only one source carries', () => {
            const request = makeRequest({
                body: { text: 'body' },
                query: { email: 'a@b.c' },
                contentType: JSON_TYPE
            });

            expect(readInput(request, { surface: 'search' })).toEqual({
                text: 'body',
                email: 'a@b.c'
            });
        });

        it('ignores sources the surface does not read', () => {
            /**
             * `path` reads params only, so a query the caller sent is not merely lower precedence —
             * it is invisible. That is what makes `DELETE /cart/items/{productId}` unable to take an id
             * from anywhere but its path.
             */
            const request = makeRequest({
                params: { productId: 'params' },
                query: { hardDelete: 'true' },
                body: { text: 'body' },
                contentType: JSON_TYPE
            });

            expect(readInput(request, { surface: 'path' })).toEqual({ productId: 'params' });
        });

        /**
         * A spread keeps keys whose value is undefined, and Mongoose would read such a key as a
         * `field: undefined` filter clause instead of ignoring it.
         */
        it('drops keys whose value is explicitly undefined', () => {
            const request = makeRequest({
                body: { text: undefined },
                query: { text: 'query' },
                contentType: JSON_TYPE
            });

            const input = readInput(request, { surface: 'search' });

            expect(input).toEqual({});
            expect(Object.keys(input)).toHaveLength(0);
        });

        it('survives a request with no body at all', () => {
            const request = makeRequest({ query: { page: '1' } });

            expect(readInput(request, { surface: 'search' })).toEqual({ page: '1' });
        });

        /**
         * Nothing is defaulted or bounded here, so `undefined` still means "did not paginate".
         * Defaults, the 1-100 bounds and the NODE_SETTINGS_PAGINATION_PAGE_SIZE fallback all live
         * in `normalizePagination` (@infrastructure/persistence/search), which runs on every search — see
         * tests/cross-cutting/search-pagination.test.ts.
         */
        it('reports absent pagination as absent, not as a default', () => {
            const input = readInput(makeRequest(), { surface: 'search' });

            expect(input.page).toBeUndefined();
            expect(input.pageSize).toBeUndefined();
        });
    });

    describe('ids', () => {
        it('prefers the first declared source that carries a value', () => {
            const request = makeRequest({
                params: { productId: OBJECT_ID },
                body: { productId: 'from-body' },
                contentType: JSON_TYPE
            });

            expect(readInput(request, { surface: 'write', ids: ['productId'] }).productId).toBe(
                OBJECT_ID
            );
        });

        it('falls back to the body when the param is absent', () => {
            const request = makeRequest({ body: { productId: OBJECT_ID }, contentType: JSON_TYPE });

            expect(readInput(request, { surface: 'write', ids: ['productId'] }).productId).toBe(
                OBJECT_ID
            );
        });

        /**
         * express 5 gives `undefined` for a body-less request, so reading a body key before
         * precedence is applied throws rather than falling through to `params`.
         */
        it('reads the route param when the request has no body at all', () => {
            const request = makeRequest({ params: { productId: OBJECT_ID } });

            expect(readInput(request, { surface: 'write', ids: ['productId'] }).productId).toBe(
                OBJECT_ID
            );
        });

        // An empty param never outvotes a body that carries a real id.
        it('lets an empty value fall through as if the key were absent', () => {
            const request = makeRequest({
                params: { id: '' },
                body: { id: OBJECT_ID },
                contentType: JSON_TYPE
            });

            expect(readInput(request, { surface: 'write', ids: ['id'] }).id).toBe(OBJECT_ID);
        });

        it('keeps an empty value when no source carries a better one', () => {
            const request = makeRequest({ query: { id: '' }, contentType: JSON_TYPE });

            expect(readInput(request, { surface: 'search', ids: ['id'] }).id).toBe('');
        });

        /**
         * A repeated id is a malformed id: it stays an array, so the id check answers 422 instead
         * of silently picking an entry.
         */
        it('keeps a repeated key as the array it arrived as', () => {
            const request = makeRequest({
                body: { id: [OBJECT_ID, 'second'] },
                contentType: JSON_TYPE
            });

            expect(readInput(request, { surface: 'search', ids: ['id'] }).id).toEqual([
                OBJECT_ID,
                'second'
            ]);
        });

        it('leaves the key absent when no source carries it', () => {
            const request = makeRequest({ contentType: JSON_TYPE });

            const input = readInput(request, { surface: 'write', ids: ['id'] });

            expect(input.id).toBeUndefined();
            expect('id' in input).toBe(false);
        });
    });

    describe('transport decoding', () => {
        it('decodes multipart booleans and string arrays', () => {
            const request = makeRequest({
                body: { active: 'false', categories: 'tools', tags: ['a', 'b'] },
                contentType: FORM_TYPE
            });

            expect(
                readInput(request, {
                    surface: 'search',
                    booleans: ['active'],
                    stringArrays: ['categories', 'tags']
                })
            ).toEqual({ active: false, categories: ['tools'], tags: ['a', 'b'] });
        });

        /**
         * Numbers, for the same reason as booleans: a multipart body carries no types, so a
         * numeric field arrives as a string and a schema declaring `z.number()` rejects it. The
         * only such field in this API is `price`, on the image-carrying product routes.
         */
        it('decodes a multipart number', () => {
            const request = makeRequest({
                body: { price: '101.5' },
                contentType: FORM_TYPE
            });

            expect(readInput(request, { surface: 'search', numbers: ['price'] })).toEqual({
                price: 101.5
            });
        });

        it('leaves an unparseable number as the string it was', () => {
            const request = makeRequest({ body: { price: 'abc' }, contentType: FORM_TYPE });

            /**
             * Not `NaN`: the validator downstream has to reject the caller's actual input with the
             * contract's own message, rather than this layer inventing a value to be rejected.
             */
            expect(readInput(request, { surface: 'search', numbers: ['price'] }).price).toBe('abc');
        });

        it('leaves a blank number alone rather than reading it as zero', () => {
            const request = makeRequest({ body: { price: '' }, contentType: FORM_TYPE });

            /**
             * `Number('')` is 0. An empty form field means "not sent", and a free product is a
             * legal price — so coercing here would turn a missing value into a valid one.
             */
            expect(readInput(request, { surface: 'search', numbers: ['price'] }).price).toBe('');
        });

        it('decodes a multipart zero, which is a legal price', () => {
            const request = makeRequest({ body: { price: '0' }, contentType: FORM_TYPE });

            expect(readInput(request, { surface: 'search', numbers: ['price'] }).price).toBe(0);
        });

        /**
         * The reason the rule is transport-conditional: a JSON body already carries its types,
         * and decoding it would destroy the type error the validator has to see.
         */
        it('leaves a JSON number string untouched, so the validator still sees the violation', () => {
            const request = makeRequest({ body: { price: '101' }, contentType: JSON_TYPE });

            expect(readInput(request, { surface: 'search', numbers: ['price'] }).price).toBe('101');
        });

        it('leaves a JSON body untouched, wrong types included', () => {
            const request = makeRequest({
                body: { active: 'not-a-boolean', categories: 42 },
                contentType: JSON_TYPE
            });

            expect(
                readInput(request, {
                    surface: 'search',
                    booleans: ['active'],
                    stringArrays: ['categories']
                })
            ).toEqual({ active: 'not-a-boolean', categories: 42 });
        });

        it('decodes a multipart JSON field, keeping a decoded null or 0', () => {
            const request = makeRequest({
                body: { nested: '{"a":[1,2]}', none: 'null', zero: '0' },
                contentType: FORM_TYPE
            });

            expect(
                readInput(request, { surface: 'search', jsonFields: ['nested', 'none', 'zero'] })
            ).toEqual({ nested: { a: [1, 2] }, none: null, zero: 0 });
        });

        it('leaves a multipart JSON field that is not JSON as the string it was', () => {
            const request = makeRequest({ body: { nested: '{oops' }, contentType: FORM_TYPE });

            expect(readInput(request, { surface: 'search', jsonFields: ['nested'] }).nested).toBe(
                '{oops'
            );
        });

        it('leaves the object of a JSON body in a JSON field untouched', () => {
            const request = makeRequest({
                body: { nested: { a: 1 }, text: '{"a":1}' },
                contentType: JSON_TYPE
            });

            expect(
                readInput(request, { surface: 'search', jsonFields: ['nested', 'text'] })
            ).toEqual({ nested: { a: 1 }, text: '{"a":1}' });
        });

        /**
         * express answers `null`, not `false`, when the request carries no body — a distinction
         * that has to be flattened, or a body-less request would be treated as a form.
         */
        it('does not treat a body with no declared content type as a form', () => {
            const request = makeRequest({ body: { active: 'false' } });

            expect(readInput(request, { surface: 'search', booleans: ['active'] }).active).toBe(
                'false'
            );
        });

        it.each([
            ['false', false],
            ['0', false],
            ['off', false],
            ['no', false],
            ['true', true],
            ['1', true],
            ['on', true],
            ['yes', true],
            ['  FALSE ', false],
            ['True', true]
        ])('reads the multipart spelling %p as %p', (input, expected) => {
            const request = makeRequest({ body: { active: input }, contentType: FORM_TYPE });

            expect(readInput(request, { surface: 'search', booleans: ['active'] }).active).toBe(
                expected
            );
        });

        /**
         * Passing it through untouched is what lets the validator answer 422. Coercing it to
         * `true` — as `!!value` did — is how a wrong-typed field became a stored `true`. The
         * empty string is neither true nor false: an empty form field must not become `true`.
         */
        it.each(['not-a-boolean', ''])(
            'passes the unrecognisable multipart value %p through for the validator to reject',
            (value) => {
                const request = makeRequest({ body: { active: value }, contentType: FORM_TYPE });

                expect(readInput(request, { surface: 'search', booleans: ['active'] }).active).toBe(
                    value
                );
            }
        );

        it.each([true, false, 42])(
            'passes the non-string multipart value %p straight through',
            (value) => {
                const request = makeRequest({ body: { active: value }, contentType: FORM_TYPE });

                expect(readInput(request, { surface: 'search', booleans: ['active'] }).active).toBe(
                    value
                );
            }
        );

        /**
         * Defaulting an absent field would turn a partial update into a full overwrite: the
         * service layer only assigns what is defined, so `[]` here would wipe the stored tags.
         */
        it.each([JSON_TYPE, FORM_TYPE])('leaves an absent field absent (%s)', (contentType) => {
            const request = makeRequest({ body: {}, contentType });

            const input = readInput(request, {
                surface: 'search',
                booleans: ['active'],
                stringArrays: ['tags']
            });

            expect(input).toEqual({});
            expect(input.active).toBeUndefined();
            expect(input.tags).toBeUndefined();
        });

        it('leaves a multipart body alone when nothing is declared to decode', () => {
            const request = makeRequest({
                body: { active: 'false', tags: 'a,b' },
                contentType: FORM_TYPE
            });

            expect(readInput(request, { surface: 'search' })).toEqual({
                active: 'false',
                tags: 'a,b'
            });
        });
    });

    /**
     * A route param and a query entry are strings by construction — there is nothing typed in
     * them to destroy — so a declared boolean coming from either is always decoded, whatever the
     * body's content type happens to be. This is what makes `?hardDelete=false` mean false rather
     * than a truthy `'false'` that permanently deletes the record.
     */
    describe('string transports', () => {
        const declaration = {
            surface: 'delete',
            booleans: ['hardDelete']
        } as const;

        it.each([
            ['true', true],
            ['false', false],
            ['1', true],
            ['0', false]
        ])('decodes the query value %p as %p', (value, expected) => {
            const request = makeRequest({ query: { hardDelete: value } });

            expect(readInput(request, declaration).hardDelete).toBe(expected);
        });

        // What `routeFlag` writes for `DELETE /products/:id/hard`.
        it('decodes a route param the same way', () => {
            const request = makeRequest({ params: { hardDelete: 'true' } });

            expect(readInput(request, declaration).hardDelete).toBe(true);
        });

        it('decodes a query entry even when the body is JSON', () => {
            const request = makeRequest({
                query: { hardDelete: 'false' },
                body: { title: 'x' },
                contentType: JSON_TYPE
            });

            expect(readInput(request, declaration).hardDelete).toBe(false);
        });

        it('passes an unrecognisable query value through for the validator to reject', () => {
            const request = makeRequest({ query: { hardDelete: 'maybe' } });

            expect(readInput(request, declaration).hardDelete).toBe('maybe');
        });

        it('leaves it absent when no source carries it, rather than deciding it is false', () => {
            const input = readInput(makeRequest(), declaration);

            expect('hardDelete' in input).toBe(false);
        });

        /**
         * The path form wins over a contradictory query: `/products/x/hard?hardDelete=false` is
         * a caller arguing with themselves, and the URL they aimed at is the more explicit one.
         */
        it('applies the declared precedence to a decoded value', () => {
            const request = makeRequest({
                params: { hardDelete: 'true' },
                query: { hardDelete: 'false' }
            });

            expect(readInput(request, declaration).hardDelete).toBe(true);
        });

        /**
         * `false` from a higher-precedence source has to survive the undefined-dropping pass —
         * it is a value, not an absence. This is the plain `booleans` rule; `hardDelete` as the
         * delete controller declares it is `anyTrue` and answers `true` here — see below.
         */
        it('does not let a decoded false fall through to a lower source', () => {
            const request = makeRequest({
                query: { hardDelete: 'false' },
                body: { hardDelete: true },
                contentType: JSON_TYPE
            });

            expect(readInput(request, declaration).hardDelete).toBe(false);
        });
    });

    /**
     * The one declared exception to precedence. `false` is `hardDelete`'s default and so is a
     * value nobody normally types; ranking sources would let a `false` that only means "unset"
     * outrank a `true` a caller deliberately spelled, on the strength of its transport.
     */
    describe('anyTrue', () => {
        const declaration = { surface: 'delete', anyTrue: ['hardDelete'] } as const;

        const read = (request: Parameters<typeof readInput>[0]) =>
            readInput(request, declaration).hardDelete;

        it('answers true when a lower-precedence source says true', () => {
            // The inversion of the precedence case above: params outrank body, and do not here.
            expect(
                read(
                    makeRequest({
                        params: { hardDelete: 'false' },
                        query: { hardDelete: 'true' }
                    })
                )
            ).toBe(true);
        });

        it('answers true when a higher-precedence source says true', () => {
            expect(
                read(
                    makeRequest({
                        params: { hardDelete: 'true' },
                        query: { hardDelete: 'false' }
                    })
                )
            ).toBe(true);
        });

        it('answers false when every source that spoke said false', () => {
            expect(
                read(
                    makeRequest({
                        params: { hardDelete: 'false' },
                        query: { hardDelete: 'false' }
                    })
                )
            ).toBe(false);
        });

        it('does not count a body `hardDelete`: a DELETE reads no body', () => {
            expect(
                'hardDelete' in
                    readInput(
                        makeRequest({ body: { hardDelete: true }, contentType: JSON_TYPE }),
                        declaration
                    )
            ).toBe(false);
        });

        it('stays absent when no source carries it, so the schema applies its default', () => {
            expect('hardDelete' in readInput(makeRequest(), declaration)).toBe(false);
        });

        /**
         * `?hardDelete=` is an untouched form field, not a statement of false — the same reading
         * `hardDeleteSchema` gives it. Were it counted, it would silently veto the body.
         */
        it('does not let a blank query entry outvote a stated true', () => {
            expect(
                read(
                    makeRequest({
                        query: { hardDelete: '' },
                        params: { hardDelete: 'true' }
                    })
                )
            ).toBe(true);
        });

        /**
         * The safety property: OR must not become a way to launder a malformed value into a
         * destroy. The undecodable value reaches the schema and answers 422.
         */
        it('passes an undecodable value through even when another source says true', () => {
            expect(
                read(
                    makeRequest({
                        query: { hardDelete: 'maybe' },
                        params: { hardDelete: 'true' }
                    })
                )
            ).toBe('maybe');
        });

        it('decodes the string transports without a separate booleans declaration', () => {
            expect(read(makeRequest({ query: { hardDelete: 'true' } }))).toBe(true);
        });
    });
});

describe('parseFormCsvList', () => {
    it.each([
        ['a CSV', '-price,title', ['-price', 'title']],
        ['a repeated key', ['-price', 'title'], ['-price', 'title']],
        [
            'a CSV inside a repeated key',
            ['-price,title', 'createdAt'],
            ['-price', 'title', 'createdAt']
        ],
        ['whitespace around a token', ' -price , title ', ['-price', 'title']],
        ['a single token', 'price', ['price']]
    ])('reads %s', (_label, input, expected) => {
        expect(parseFormCsvList(input)).toEqual(expected);
    });

    it.each([[''], [' '], [','], [['', ' ']]])('reads %j as not sent', (input) => {
        expect(parseFormCsvList(input)).toBeUndefined();
    });

    it('returns a non-string value untouched, for the validator to refuse', () => {
        const nested = { a: 'b' };

        expect(parseFormCsvList(nested)).toBe(nested);
        expect(parseFormCsvList(['price', 7])).toEqual(['price', 7]);
    });
});

describe('readInput — csvLists', () => {
    const declaration = { surface: 'search', csvLists: ['sort'] } as const;

    it('splits the same CSV in a query but refuses to split it in a JSON body', () => {
        const fromQuery = readInput(makeRequest({ query: { sort: '-price,title' } }), declaration);
        const fromBody = readInput(
            makeRequest({ body: { sort: ['-price,title'] }, contentType: JSON_TYPE }),
            declaration
        );

        expect(fromQuery.sort).toEqual(['-price', 'title']);
        expect(fromBody.sort).toEqual(['-price,title']);
    });

    it('leaves a JSON body string and an empty array exactly as sent', () => {
        const asString = readInput(
            makeRequest({ body: { sort: '-price' }, contentType: JSON_TYPE }),
            declaration
        );
        const asEmpty = readInput(
            makeRequest({ body: { sort: [] }, contentType: JSON_TYPE }),
            declaration
        );

        expect(asString.sort).toBe('-price');
        expect(asEmpty.sort).toEqual([]);
    });

    it('drops a blank query sort altogether, leaving no sort key', () => {
        expect(readInput(makeRequest({ query: { sort: '' } }), declaration)).not.toHaveProperty(
            'sort'
        );
    });
});

describe('parseFormBoolean', () => {
    it.each(['true', '1', 'on', 'yes', ' TRUE '])('reads %p as true', (value) => {
        expect(parseFormBoolean(value)).toBe(true);
    });

    it.each(['false', '0', 'off', 'no'])('reads %p as false', (value) => {
        expect(parseFormBoolean(value)).toBe(false);
    });

    it('returns an unrecognised word untouched, for the validator to reject', () => {
        expect(parseFormBoolean('garbage')).toBe('garbage');
    });

    it('does not resolve to an inherited Object.prototype member', () => {
        /**
         * The defect this closes: a plain-object lookup keyed on user input, `word in
         * FORM_BOOLEANS`, is true for 'constructor' because every object inherits it from
         * `Object.prototype` — so `?flag=constructor` decoded to the Object constructor function
         * rather than reaching the validator as an unrecognised string.
         */
        expect(parseFormBoolean('constructor')).toBe('constructor');
        expect(parseFormBoolean('toString')).toBe('toString');
        expect(parseFormBoolean('__proto__')).toBe('__proto__');
    });

    it('leaves a non-string value untouched', () => {
        expect(parseFormBoolean(true)).toBe(true);
        expect(parseFormBoolean(undefined)).toBe(undefined);
    });
});

/**
 * A request stand-in carrying only what `callerContextOf` reads — deliberately not `makeRequest`
 * above, which stubs the body/query/params machinery this has no use for.
 */
const makeCallerRequest = (
    overrides: {
        ip?: string;
        headers?: Record<string, string | string[] | undefined>;
        authContext?: Request['authContext'];
        requestId?: string;
    } = {}
) =>
    asStub<Request>({
        ip: overrides.ip,
        headers: overrides.headers ?? {},
        authContext: overrides.authContext,
        /**
         * Both, because `getAuth` sets both. A stub carrying only the session would let the
         * context be built from a caller nothing ever resolved.
         */
        caller: overrides.authContext && callerInScope(overrides.authContext, 'tenant'),
        requestId: overrides.requestId
    });

describe('callerContextOf', () => {
    it('extracts ip, user-agent, host, requestId and the authenticated caller', () => {
        const context = callerContextOf(
            makeCallerRequest({
                ip: '10.0.0.1',
                headers: { 'user-agent': 'Mozilla/5.0', host: 'app.example.com' },
                authContext: asCustomer('user-1'),
                requestId: 'req-111'
            })
        );

        expect(context).toEqual({
            /**
             * The CALLER, not the session: an audit row and an analytics event are about which
             * keys were held, and identity beyond the id is nobody's business downstream.
             */
            caller: callerInScope(asCustomer('user-1'), 'tenant'),
            /**
             * A customer holds no STAFF role, so there is no name behind that caller — see
             * `actorRoleName`'s docblock on `CallerContext`.
             */
            ip: '10.0.0.1',
            userAgent: 'Mozilla/5.0',
            host: 'app.example.com',
            requestId: 'req-111',
            analyticsConsent: false
        });
    });

    it('passes the session epoch on, and carries none for a request without one', () => {
        const withEpoch = callerContextOf(
            makeCallerRequest({
                authContext: { ...asCustomer('user-1'), sessionEpoch: 1_700_000_000_123 }
            })
        );
        const without = callerContextOf(makeCallerRequest({ authContext: asCustomer('user-1') }));

        expect(withEpoch.sessionEpoch).toBe(1_700_000_000_123);
        // `0` is a real epoch (an account that never ended its sessions): only absence is absence.
        expect(
            callerContextOf(
                makeCallerRequest({ authContext: { ...asCustomer('user-1'), sessionEpoch: 0 } })
            ).sessionEpoch
        ).toBe(0);
        expect(without.sessionEpoch).toBeUndefined();
    });

    it('normalizes a repeated user-agent header to its first element', () => {
        const context = callerContextOf(
            makeCallerRequest({ headers: { 'user-agent': ['agent-a', 'agent-b'] } })
        );

        expect(context.userAgent).toBe('agent-a');
    });

    it('defaults to a caller who proved nothing when the request carries no auth context', () => {
        const context = callerContextOf(makeCallerRequest({ ip: '9.9.9.9' }));

        /**
         * Not the `guest` ROLE: this is what the trail records for a request the resolver never
         * saw, and an empty key list is the honest answer to "what had this request proved".
         * `scope: 'platform'` is not a claim about which world the request acts in — the empty
         * permissions list makes every scope-gated check fail alike — it is the branch of the
         * `Caller` union that needs no tenant id; see `STRANGER`'s own comment.
         */
        expect(context.caller).toEqual({
            id: null,
            tenantId: null,
            scope: 'platform',
            permissions: [],
            unrestricted: false,
            system: false
        });
        expect(context.ip).toBe('9.9.9.9');
        expect(context.userAgent).toBeUndefined();
        expect(context.host).toBeUndefined();
        expect(context.requestId).toBeUndefined();
        // No header, no stored answer: never asked, which is not a no.
        expect(context.analyticsConsent).toBeUndefined();
        // Same reasoning as `caller` above: nothing was resolved, so there is no name either.
        expect(context.actorRoleName).toBeUndefined();
    });

    it('reads analytics consent off the header for an anonymous caller, decoding boolean spellings', () => {
        expect(
            callerContextOf(makeCallerRequest({ headers: { 'analytics-consent': 'true' } }))
                .analyticsConsent
        ).toBe(true);
        expect(
            callerContextOf(makeCallerRequest({ headers: { 'analytics-consent': 'false' } }))
                .analyticsConsent
        ).toBe(false);
        // Anything unrecognised reads as not asked, matching an absent header.
        expect(
            callerContextOf(makeCallerRequest({ headers: { 'analytics-consent': 'maybe' } }))
                .analyticsConsent
        ).toBeUndefined();
    });

    it('prefers the stored consent over the header once the account has granted it', () => {
        const context = callerContextOf(
            makeCallerRequest({
                headers: { 'analytics-consent': 'false' },
                authContext: {
                    id: 'user-1',
                    email: 'a@b.c',
                    username: 'a',
                    roles: { tenant: null, platform: null },
                    tenantId: 'tenant-1',
                    authTime: 0,
                    amr: [],
                    twoFactorArmed: false,
                    authenticatorArmed: false,
                    verified: true,
                    analyticsConsent: true
                }
            })
        );

        expect(context.analyticsConsent).toBe(true);
    });

    it('keeps a stored "no" against a header that says yes', () => {
        const context = callerContextOf(
            makeCallerRequest({
                headers: { 'analytics-consent': 'true' },
                authContext: {
                    id: 'user-1',
                    email: 'a@b.c',
                    username: 'a',
                    roles: { tenant: null, platform: null },
                    tenantId: 'tenant-1',
                    authTime: 0,
                    amr: [],
                    twoFactorArmed: false,
                    authenticatorArmed: false,
                    verified: true,
                    analyticsConsent: false
                }
            })
        );

        expect(context.analyticsConsent).toBe(false);
    });

    it('lets the header speak for an account that has never answered', () => {
        const context = callerContextOf(
            makeCallerRequest({
                headers: { 'analytics-consent': 'true' },
                authContext: {
                    id: 'user-1',
                    email: 'a@b.c',
                    username: 'a',
                    roles: { tenant: null, platform: null },
                    tenantId: 'tenant-1',
                    authTime: 0,
                    amr: [],
                    twoFactorArmed: false,
                    authenticatorArmed: false,
                    verified: true
                }
            })
        );

        expect(context.analyticsConsent).toBe(true);
    });
});
