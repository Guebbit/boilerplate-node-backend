/**
 * What a request with a BAD BODY gets — the status, and that it is never a 500.
 *
 * A client error must be distinguishable from a server fault in metrics and alerting: nobody
 * should be able to drive the 5xx rate with one malformed request.
 *
 * | Send | Answer |
 * | --- | --- |
 * | Body over `NODE_JSON_BODY_LIMIT` | 413 |
 * | Malformed JSON | 400 |
 * | A JSON value that is not an object | 422 |
 * | A charset or content-encoding the parser cannot read | 415 |
 * | A content-type the operation does not declare | 415 |
 * | Malformed multipart (no boundary, cut short) | 400 |
 * | No content-type at all | the route's own answer |
 *
 * The last row is the one easy to get wrong twice. Express 5 leaves `request.body` UNDEFINED
 * when no parser matched — not `{}`, the way express 4 did — so an unguarded destructure throws
 * synchronously, before any promise chain's `.catch` can see it. The fix is a guard at each read,
 * NOT a 400: the request reaches its route and gets whatever that route says about a request
 * missing every field, which for a create is a 422 — and for login too: see the enumeration test
 * below for why that is NOT the same answer a wrong password gets, and is not meant to be.
 *
 * Also holds the hostile-CONTENT cases (depth, `__proto__`), which are a different question —
 * well-formed bodies carrying something nasty — but need this exact harness.
 *
 * @see docs/understand/request-flow.md#validation-at-the-edge-rules-inside
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { parse as parseYaml } from 'yaml';
import { api, authenticateAs } from '@tests/http';
import { setupTestDb } from '@tests/setup-test-db';
import { createUser, PLAIN_PASSWORD } from '@modules/users/tests/factories';
import { withoutInstance } from '@tests/problem';
import { MISSING_ID } from '@tests/ids';
import { asStub } from '@tests/stub';
import { logger } from '@infrastructure/adapters/logger';
import { httpRequestsTotal } from '@infrastructure/observability/metrics-http';

setupTestDb();

/** Comfortably past `NODE_JSON_BODY_LIMIT` (`src/app/config.ts`, 100kb by default). */
const OVERSIZED_BODY = JSON.stringify({ email: 'a'.repeat(200_000) });

/** The admin signed in for the running test, made on first use: a loop over doors needs one, not one per door. */
let signedIn: Promise<string> | undefined;

beforeEach(() => {
    signedIn = undefined;
});

/**
 * The bearer of an admin made inside the test that uses it: `setupTestDb` empties the database
 * between tests, so an account made once at module level would not exist any more.
 * @returns the bearer of this test's admin
 */
const adminBearer = (): Promise<string> =>
    (signedIn ??= authenticateAs('admin').then(({ bearer }) => bearer));

/**
 * Every route that reads `request.body` without parsing it through Zod first — the sites a guard
 * is required at, or an unguarded destructure throws a `TypeError` on a body express never parsed.
 *
 * `POST /account/signup`, `PUT /account` and `PUT /notes/{id}/cover` are multipart routes and are
 * here deliberately: multer is no protection, it calls `next()` untouched when the content-type is
 * not multipart. `PUT /account`, `POST /users`, `POST /notes` and the cover door sit behind an
 * auth guard, so `authorize` gets a session onto the request before the guard can turn a
 * body-parsing question into a 401 one.
 */
const BODY_READING_ROUTES = [
    { method: 'post' as const, path: '/notes', authorize: adminBearer },
    { method: 'put' as const, path: `/notes/${MISSING_ID}/cover`, authorize: adminBearer },
    { method: 'post' as const, path: '/account/login', authorize: undefined },
    { method: 'post' as const, path: '/account/signup', authorize: undefined },
    {
        method: 'put' as const,
        path: '/account',
        authorize: async () => {
            const { bearer } = await authenticateAs('user');
            return bearer;
        }
    },
    { method: 'post' as const, path: '/users', authorize: adminBearer }
];

/**
 * The POST doors the refusals below are driven through: a guarded one (a note) and a public one
 * (the login). Every refusal is app-level and runs before any route, so it must hold on both.
 */
const DOORS = [
    { label: 'POST /notes', path: '/notes', authorize: adminBearer },
    { label: 'POST /account/login', path: '/account/login', authorize: undefined }
];

/**
 * The `Authorization` header a door needs, or none.
 * @param authorize - the door's sign-in, when it has one
 */
const credentialOf = async (authorize?: () => Promise<string>): Promise<Record<string, string>> =>
    authorize ? { Authorization: await authorize() } : {};

describe('a body the parser refused', () => {
    it.each(DOORS)('answers 413 when the body is over the size limit: $label', async (door) => {
        const response = await api()
            .post(door.path)
            .set(await credentialOf(door.authorize))
            .set('Content-Type', 'application/json')
            .send(OVERSIZED_BODY);

        expect(response.status).toBe(413);
        expect(response.body.errors[0].code).toBe('CONTENT_TOO_LARGE');
    });

    it.each(DOORS)('answers 400 when the JSON is malformed: $label', async (door) => {
        const response = await api()
            .post(door.path)
            .set(await credentialOf(door.authorize))
            .set('Content-Type', 'application/json')
            .send('{"email":');

        expect(response.status).toBe(400);
        expect(response.body.errors[0].code).toBe('BAD_REQUEST');
    });

    /**
     * Well-formed JSON that is not an object. The parser is non-strict, so these reach the app, and
     * the shape guard answers before any route: a route's own body reader would have turned each
     * into `{}` (a 200 no-op on a PATCH, an unfiltered search, a soft delete on a DELETE).
     */
    it.each([
        ['POST /notes', 'post', '/notes', 'application/json', adminBearer],
        [
            'PATCH merge-patch /notes/{id}',
            'patch',
            `/notes/${MISSING_ID}`,
            'application/merge-patch+json',
            adminBearer
        ],
        ['POST /notes/search', 'post', '/notes/search', 'application/json', adminBearer],
        ['POST /account/login', 'post', '/account/login', 'application/json', undefined],
        [
            'PATCH merge-patch /users/{id}',
            'patch',
            `/users/${MISSING_ID}`,
            'application/merge-patch+json',
            undefined
        ]
    ])(
        'answers 422 on a body that is not an object: %s',
        async (_label, method, url, type, authorize) => {
            for (const body of ['5', '"x"', 'true', 'null', '[]']) {
                const response = await api()
                    [method as 'post' | 'patch'](url)
                    .set(await credentialOf(authorize))
                    .set('Content-Type', type)
                    .send(body);

                expect(response.status).toBe(422);
                expect(response.body.errors[0].code).toBe('VALIDATION_ERROR');
            }
        }
    );

    /**
     * An action POST declares no body, so any body is refused by the 415 guard, which runs before
     * the parser: the same five bodies the 422 table sends answer 415, never a parse or shape error.
     */
    it('answers 415 on a body sent to a write that declares none: POST /notes/{id}/publish', async () => {
        for (const body of ['5', '"x"', 'true', 'null', '[]']) {
            const response = await api()
                .post(`/notes/${MISSING_ID}/publish`)
                .set(await credentialOf(adminBearer))
                .set('Content-Type', 'application/json')
                .send(body);

            expect(response.status).toBe(415);
        }
    });

    /**
     * 415, and BOTH ways body-parser reaches it — `charset.unsupported` and
     * `encoding.unsupported` are separate throw sites and only one of them would catch a
     * regression in the other.
     *
     * Not a hand-set `.status` on an `Error`: that would assert the handler reads the fields the
     * test wrote, which is the one thing not in question. These are headers a client can really
     * send, refused by the real parser in front of the real app.
     *
     * The statuses body-parser does NOT reach this way are worth knowing while reading the
     * cases: `charset=utf-7` is accepted outright, and `charset=utf-32` decodes to nonsense and
     * comes back 400 `entity.parse.failed`, not 415.
     */
    it.each([
        ['an unreadable charset', { 'Content-Type': 'application/json; charset=iso-8859-1' }],
        [
            'an unreadable content-encoding',
            { 'Content-Type': 'application/json', 'Content-Encoding': 'nonsense' }
        ]
    ])('answers 415 on %s', async (_label, headers) => {
        for (const door of DOORS) {
            const response = await api()
                .post(door.path)
                .set(await credentialOf(door.authorize))
                .set(headers)
                .send('{"email":"a@b.c"}');

            expect(response.status).toBe(415);
            expect(response.body.errors[0].code).toBe('UNSUPPORTED_MEDIA_TYPE');
        }
    });

    /**
     * The contract half of the same change. 415 is an APP-level response — nothing in
     * a module's fragment declares it — so it reaches the spec only through
     * `x-app-level-responses`, and an operation that accepts a body must carry it. Asserted here
     * rather than in a contract test because the status and its declaration were added together
     * and are worth failing together.
     *
     * Under the operation's OWN `responses`, not just present somewhere in the file: the
     * component the ref points at is declared once regardless of whether the merge that attaches
     * it to the operation ran at all.
     */
    it('is a status the contract declares for the operation that answered it', () => {
        const bundled = parseYaml(
            readFileSync(path.join(__dirname, '..', '..', 'openapi.yaml'), 'utf8')
        ) as { paths: Record<string, { post?: { responses?: Record<string, unknown> } }> };

        for (const door of DOORS) {
            const responses = bundled.paths[door.path]?.post?.responses;

            expect(responses).toHaveProperty('415');
            expect(JSON.stringify(responses?.['415'])).toContain('UnsupportedMediaType');
        }
    });

    /**
     * The generic branch reads the `http-errors` contract rather than a list of `.type` strings,
     * so the message must stay a constant of ours. body-parser's own text is short and harmless
     * today; forwarding it is the habit that eventually forwards a driver error naming a host.
     */
    it.each(DOORS)(
        'says nothing about what the parser actually objected to: $label',
        async (door) => {
            const response = await api()
                .post(door.path)
                .set(await credentialOf(door.authorize))
                .set('Content-Type', 'application/json')
                .send('{"email":');

            expect(JSON.stringify(response.body)).not.toContain('JSON');
            expect(JSON.stringify(response.body)).not.toContain('position');
        }
    );
});

describe('a malformed multipart body', () => {
    /** A note's cover, a customer upload door and a staff one: all sit behind multer. */
    const UPLOAD_ROUTES = [
        { method: 'put' as const, path: `/notes/${MISSING_ID}/cover`, role: 'admin' as const },
        { method: 'put' as const, path: '/account', role: 'user' as const },
        { method: 'put' as const, path: '/users/65dc8a99604c307b702b5ccc', role: 'admin' as const }
    ];

    const MALFORMED_BODIES = [
        ['no boundary', 'multipart/form-data', '--X\r\nfoo'],
        ['cut short', 'multipart/form-data; boundary=X', '--X\r\nfoo']
    ] as const;

    it.each(
        UPLOAD_ROUTES.flatMap((route) =>
            MALFORMED_BODIES.map(([label, type, body]) => ({ route, label, type, body }))
        )
    )('answers 400 on $route.method $route.path with $label', async ({ route, type, body }) => {
        const { bearer } = await authenticateAs(route.role);

        const response = await api()
            [route.method](route.path)
            .set('Authorization', bearer)
            .set('Content-Type', type)
            .send(body);

        expect(response.status).toBe(400);
    });
});

describe('a body express never parsed', () => {
    /**
     * `< 500` alone is true for a 401 too, which every guarded route answers on ANY unauthorized
     * request — a body-parsing bug behind the guard would still pass. A real session (or, for
     * `/users`, a caller with `create:User`) proves the request actually reached the
     * controller's own guard, not the auth middleware in front of it.
     */
    it.each(BODY_READING_ROUTES)(
        '$method $path answers 415 to a text/plain body',
        async ({ method, path, authorize }) => {
            const response = await api()
                [method](path)
                .set('Content-Type', 'text/plain')
                .set(authorize ? { Authorization: await authorize() } : {})
                .send('not json at all');

            expect(response.status).toBe(415);
        }
    );

    /**
     * Express matches `/Notes` to the `/notes` routes, so the gate has to as well: a path spelled in
     * another case must not wave a body through unchecked.
     */
    it('answers 415 to a text/plain body on a path spelled in another case', async () => {
        const { bearer } = await authenticateAs('admin');

        const response = await api()
            .patch(`/Notes/${MISSING_ID}`)
            .set('Authorization', bearer)
            .set('Content-Type', 'text/plain')
            .send('{"title":"x"}');

        expect(response.status).toBe(415);
    });

    it.each(BODY_READING_ROUTES)(
        '$method $path does not fail with no content-type at all',
        async ({ method, path, authorize }) => {
            const response = await api()
                [method](path)
                .set(authorize ? { Authorization: await authorize() } : {})
                .send();

            expect(response.status).toBeLessThan(500);
            expect(response.status).not.toBe(401);
        }
    );

    /**
     * The enumeration property, which is the one that actually matters here: a malformed login
     * must answer the same whether or not the address exists. The 500 broke this by construction
     * — a server fault is not an answer about credentials at all — and a fix that answered 400
     * for one shape and 422 for another would only be safe as long as neither depended on the
     * account.
     *
     * Deliberately NOT asserted: that a bodyless login matches a WRONG-PASSWORD login. It does
     * not — an unparsable body is 422 and a wrong password is 401, because `accountService.login`
     * parses `LoginBody` itself. That split is intended, and `postLogin`'s own comment says why:
     * the shape of a guess is not a secret, only whether the account exists is.
     */
    it('answers a malformed login the same for a real address as for an unknown one', async () => {
        const user = await createUser({ verifiedAt: new Date() }, 'customer');

        const known = await api()
            .post('/account/login')
            .set('Content-Type', 'text/plain')
            .send(user.email);

        const unknown = await api()
            .post('/account/login')
            .set('Content-Type', 'text/plain')
            .send('nobody@example.com');

        expect(known.status).toBe(unknown.status);
        expect(known.status).toBeLessThan(500);
        expect(JSON.stringify(withoutInstance(known.body))).toBe(
            JSON.stringify(withoutInstance(unknown.body))
        );
    });

    /** The same shape still creates a note, so the guard did not quietly break the happy path. */
    it('still creates a note from a correct body', async () => {
        const { bearer } = await authenticateAs('admin');

        const response = await api()
            .post('/notes')
            .set('Authorization', bearer)
            .send({ title: 'A title', body: 'A body' });

        expect(response.status).toBe(201);
    });

    /** And the same shape still logs in, so the guard did not quietly break the happy path. */
    it('still logs in a correct credential', async () => {
        const user = await createUser({ verifiedAt: new Date() }, 'customer');

        const response = await api()
            .post('/account/login')
            .send({ email: user.email, password: PLAIN_PASSWORD });

        expect(response.status).toBe(200);
    });
});

describe('hostile content in a well-formed body', () => {
    /**
     * `express.json`'s limit is a BYTE cap, so depth was bounded only by size, and a 100 kB body
     * of `[[[…]]]` made every recursive walker behind it throw `RangeError` (a repeatable 500).
     * `limitJsonDepth` refuses past 32 levels, right after the parser, with a 400.
     */
    it.each(DOORS)(
        'refuses a body nested past the depth limit with a 400, not a 500: $label',
        async (door) => {
            let nested = '{"title":"t"}';
            for (let depth = 0; depth < 200; depth += 1) nested = `{"a":${nested}}`;

            const response = await api()
                .post(door.path)
                .set(await credentialOf(door.authorize))
                .set('Content-Type', 'application/json')
                .send(nested);

            expect(response.status).toBe(400);
            expect(response.body.errors[0]).toMatchObject({
                code: 'BAD_REQUEST',
                details: { reason: 'body-too-deep', maxDepth: 32 }
            });
        }
    );

    it('refuses the 100 kB `[[[…]]]` body that overflowed every recursive walker', async () => {
        const hostile = `{"title":${'['.repeat(49_990)}${']'.repeat(49_990)}}`;

        for (const route of [
            { path: '/notes/search', authorize: adminBearer },
            { path: '/notes', authorize: adminBearer },
            { path: '/users/search', authorize: undefined },
            { path: '/account/login', authorize: undefined }
        ]) {
            const response = await api()
                .post(route.path)
                .set(await credentialOf(route.authorize))
                .set('Content-Type', 'application/json')
                .send(hostile);

            expect(response.status).toBe(400);
        }
    });

    it.each(DOORS)(
        'lets a body within the depth limit past the depth guard: $label',
        async (door) => {
            let nested = '{"title":"t","body":"b","email":"a@b.test","password":"whatever12"}';
            for (let depth = 0; depth < 20; depth += 1) nested = `{"a":${nested}}`;

            const response = await api()
                .post(door.path)
                .set(await credentialOf(door.authorize))
                .set('Content-Type', 'application/json')
                .send(nested);

            expect(response.status).not.toBe(400);
            expect(response.status).toBeLessThan(500);
        }
    );

    it.each([
        { label: 'POST /notes', path: '/notes', authorize: adminBearer },
        { label: 'POST /account/signup', path: '/account/signup', authorize: undefined }
    ])(
        'also guards an Idempotency-Key request, whose fingerprint walks the body: $label',
        async (door) => {
            const hostile = `{"title":${'['.repeat(49_990)}${']'.repeat(49_990)}}`;

            const response = await api()
                .post(door.path)
                .set(await credentialOf(door.authorize))
                .set('Content-Type', 'application/json')
                .set('Idempotency-Key', 'deep-body-1')
                .send(hostile);

            expect(response.status).toBe(400);
        }
    );

    /**
     * One end-to-end statement that an ordinary route does not pollute the prototype. The ledger
     * path and the serializer are covered elsewhere; what was missing is the plain case, and it
     * is expected green — body schemas are strict (`z.strictObject`), so an unknown key is refused.
     */
    it.each(DOORS)(
        'does not let a __proto__ key in a body reach Object.prototype: $label',
        async (door) => {
            const response = await api()
                .post(door.path)
                .set(await credentialOf(door.authorize))
                .set('Content-Type', 'application/json')
                .send('{"title":"t","body":"b","__proto__":{"polluted":true}}');

            expect(response.status).toBeLessThan(500);
            expect(asStub<{ polluted?: unknown }>({}).polluted).toBeUndefined();
        }
    );
});

/** The counter's value for the refused request's own series; no series yet is 0. */
const refusedCount = (): Promise<number> =>
    httpRequestsTotal
        .get()
        .then(
            ({ values }) =>
                values.find(
                    ({ labels }) =>
                        labels.method === 'POST' &&
                        labels.route === 'unmatched' &&
                        labels.status_code === '415'
                )?.value ?? 0
        );

describe('what a refused body leaves behind', () => {
    it('leaves one access line and one metric sample', async () => {
        const before = await refusedCount();
        const log = jest.spyOn(logger, 'log').mockImplementation(() => logger);

        const response = await api().post('/notes').set('Content-Type', 'text/plain').send('x');
        const accessLines = log.mock.calls.filter(([, message]) => message.startsWith('POST '));
        log.mockRestore();

        expect(response.status).toBe(415);
        expect(accessLines).toHaveLength(1);
        expect(accessLines[0][0]).toBe('warn');
        expect(accessLines[0][1]).toMatch(/^POST unmatched 415 /);
        expect(await refusedCount()).toBe(before + 1);
    });
});
