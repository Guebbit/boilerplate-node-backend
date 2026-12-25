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
 * missing every field, which for a create is a 422.
 *
 * Also holds the hostile-CONTENT cases (depth, `__proto__`), which are a different question —
 * well-formed bodies carrying something nasty — but need this exact harness.
 *
 * @see docs/understand/request-flow.md#validation-at-the-edge-rules-inside
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { parse as parseYaml } from 'yaml';
import { ADMIN_KEY, api } from '@tests/http';
import { setupTestDb } from '@tests/setup-test-db';
import { MISSING_ID } from '@tests/ids';
import { asStub } from '@tests/stub';
import { logger } from '@infrastructure/adapters/logger';
import { httpRequestsTotal } from '@infrastructure/observability/metrics-http';

setupTestDb();

/** Comfortably past `NODE_JSON_BODY_LIMIT` (`src/app/config.ts`, 100kb by default). */
const OVERSIZED_BODY = JSON.stringify({ email: 'a'.repeat(200_000) });

/** The key's bearer, sent on every request here: the body is the question, not the sign-in. */
const BEARER = `Bearer ${ADMIN_KEY}`;

/**
 * Every route that reads `request.body` without parsing it through Zod first — the sites a guard
 * is required at, or an unguarded destructure throws a `TypeError` on a body express never parsed.
 *
 * `PUT /notes/{id}/cover` is a multipart route and is here deliberately: multer is no protection,
 * it calls `next()` untouched when the content-type is not multipart. Both sit behind an auth
 * guard, so the bearer is sent before the guard can turn a body-parsing question into a 401 one.
 */
const BODY_READING_ROUTES = [
    { method: 'post' as const, path: '/notes' },
    { method: 'put' as const, path: `/notes/${MISSING_ID}/cover` }
];

describe('a body the parser refused', () => {
    it('answers 413 when the body is over the size limit', async () => {
        const response = await api()
            .post('/notes')
            .set('Authorization', BEARER)
            .set('Content-Type', 'application/json')
            .send(OVERSIZED_BODY);

        expect(response.status).toBe(413);
        expect(response.body.errors[0].code).toBe('CONTENT_TOO_LARGE');
    });

    it('answers 400 when the JSON is malformed', async () => {
        const response = await api()
            .post('/notes')
            .set('Authorization', BEARER)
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
        ['POST /notes', 'post', '/notes', 'application/json'],
        [
            'PATCH merge-patch /notes/{id}',
            'patch',
            `/notes/${MISSING_ID}`,
            'application/merge-patch+json'
        ],
        ['POST /notes/search', 'post', '/notes/search', 'application/json']
    ])('answers 422 on a body that is not an object: %s', async (_label, method, url, type) => {
        for (const body of ['5', '"x"', 'true', 'null', '[]']) {
            const response = await api()
                [method as 'post' | 'patch'](url)
                .set('Authorization', BEARER)
                .set('Content-Type', type)
                .send(body);

            expect(response.status).toBe(422);
            expect(response.body.errors[0].code).toBe('VALIDATION_ERROR');
        }
    });

    /**
     * An action POST declares no body, so any body is refused by the 415 guard, which runs before
     * the parser: the same five bodies the 422 table sends answer 415, never a parse or shape error.
     */
    it('answers 415 on a body sent to a write that declares none: POST /notes/{id}/publish', async () => {
        for (const body of ['5', '"x"', 'true', 'null', '[]']) {
            const response = await api()
                .post(`/notes/${MISSING_ID}/publish`)
                .set('Authorization', BEARER)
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
        const response = await api()
            .post('/notes')
            .set('Authorization', BEARER)
            .set(headers)
            .send('{"email":"a@b.c"}');

        expect(response.status).toBe(415);
        expect(response.body.errors[0].code).toBe('UNSUPPORTED_MEDIA_TYPE');
    });

    /**
     * The contract half of the same change. 415 is an APP-level response — nothing in
     * `notes`' fragment declares it — so it reaches the spec only through
     * `x-app-level-responses`, and an operation that accepts a body must carry it. Asserted here
     * rather than in a contract test because the status and its declaration were added together
     * and are worth failing together.
     *
     * Under the operation's OWN `responses`, not just present somewhere in the file: the
     * component the ref points at is declared once regardless of whether the merge that attaches
     * it to `POST /notes` ran at all.
     */
    it('is a status the contract declares for the operation that answered it', () => {
        const bundled = parseYaml(
            readFileSync(path.join(__dirname, '..', '..', 'openapi.yaml'), 'utf8')
        ) as { paths: Record<string, { post?: { responses?: Record<string, unknown> } }> };

        const responses = bundled.paths['/notes']?.post?.responses;

        expect(responses).toHaveProperty('415');
        expect(JSON.stringify(responses?.['415'])).toContain('UnsupportedMediaType');
    });

    /**
     * The generic branch reads the `http-errors` contract rather than a list of `.type` strings,
     * so the message must stay a constant of ours. body-parser's own text is short and harmless
     * today; forwarding it is the habit that eventually forwards a driver error naming a host.
     */
    it('says nothing about what the parser actually objected to', async () => {
        const response = await api()
            .post('/notes')
            .set('Authorization', BEARER)
            .set('Content-Type', 'application/json')
            .send('{"email":');

        expect(JSON.stringify(response.body)).not.toContain('JSON');
        expect(JSON.stringify(response.body)).not.toContain('position');
    });
});

describe('a malformed multipart body', () => {
    /** The one upload door: it sits behind multer. */
    const UPLOAD_ROUTES = [{ method: 'put' as const, path: `/notes/${MISSING_ID}/cover` }];

    const MALFORMED_BODIES = [
        ['no boundary', 'multipart/form-data', '--X\r\nfoo'],
        ['cut short', 'multipart/form-data; boundary=X', '--X\r\nfoo']
    ] as const;

    it.each(
        UPLOAD_ROUTES.flatMap((route) =>
            MALFORMED_BODIES.map(([label, type, body]) => ({ route, label, type, body }))
        )
    )('answers 400 on $route.method $route.path with $label', async ({ route, type, body }) => {
        const response = await api()
            [route.method](route.path)
            .set('Authorization', BEARER)
            .set('Content-Type', type)
            .send(body);

        expect(response.status).toBe(400);
    });
});

describe('a body express never parsed', () => {
    /**
     * `< 500` alone is true for a 401 too, which every guarded route answers on ANY unauthorized
     * request — a body-parsing bug behind the guard would still pass. A real session (or, for
     * `/notes`, a caller with `create:Note`) proves the request actually reached the
     * controller's own guard, not the auth middleware in front of it.
     */
    it.each(BODY_READING_ROUTES)(
        '$method $path answers 415 to a text/plain body',
        async ({ method, path }) => {
            const response = await api()
                [method](path)
                .set('Content-Type', 'text/plain')
                .set('Authorization', BEARER)
                .send('not json at all');

            expect(response.status).toBe(415);
        }
    );

    /**
     * Express matches `/Notes` to the `/notes` routes, so the gate has to as well: a path spelled in
     * another case must not wave a body through unchecked.
     */
    it('answers 415 to a text/plain body on a path spelled in another case', async () => {
        const response = await api()
            .patch(`/Notes/${MISSING_ID}`)
            .set('Authorization', BEARER)
            .set('Content-Type', 'text/plain')
            .send('{"title":"x"}');

        expect(response.status).toBe(415);
    });

    it.each(BODY_READING_ROUTES)(
        '$method $path does not fail with no content-type at all',
        async ({ method, path }) => {
            const response = await api()[method](path).set('Authorization', BEARER).send();

            expect(response.status).toBeLessThan(500);
            expect(response.status).not.toBe(401);
        }
    );

    /** The same shape still creates a note, so the guard did not quietly break the happy path. */
    it('still creates a note from a correct body', async () => {
        const response = await api()
            .post('/notes')
            .set('Authorization', BEARER)
            .send({ title: 'A title', body: 'A body' });

        expect(response.status).toBe(201);
    });
});

describe('hostile content in a well-formed body', () => {
    /**
     * `express.json`'s limit is a BYTE cap, so depth was bounded only by size, and a 100 kB body
     * of `[[[…]]]` made every recursive walker behind it throw `RangeError` (a repeatable 500).
     * `limitJsonDepth` refuses past 32 levels, right after the parser, with a 400.
     */
    it('refuses a body nested past the depth limit with a 400, not a 500', async () => {
        let nested = '{"title":"t"}';
        for (let depth = 0; depth < 200; depth += 1) nested = `{"a":${nested}}`;

        const response = await api()
            .post('/notes')
            .set('Authorization', BEARER)
            .set('Content-Type', 'application/json')
            .send(nested);

        expect(response.status).toBe(400);
        expect(response.body.errors[0]).toMatchObject({
            code: 'BAD_REQUEST',
            details: { reason: 'body-too-deep', maxDepth: 32 }
        });
    });

    it('refuses the 100 kB `[[[…]]]` body that overflowed every recursive walker', async () => {
        const hostile = `{"title":${'['.repeat(49_990)}${']'.repeat(49_990)}}`;

        for (const route of ['/notes/search', '/notes']) {
            const response = await api()
                .post(route)
                .set('Authorization', BEARER)
                .set('Content-Type', 'application/json')
                .send(hostile);

            expect(response.status).toBe(400);
        }
    });

    it('lets a body within the depth limit past the depth guard', async () => {
        let nested = '{"title":"t","body":"b"}';
        for (let depth = 0; depth < 20; depth += 1) nested = `{"a":${nested}}`;

        const response = await api()
            .post('/notes')
            .set('Authorization', BEARER)
            .set('Content-Type', 'application/json')
            .send(nested);

        expect(response.status).not.toBe(400);
        expect(response.status).toBeLessThan(500);
    });

    it('also guards an Idempotency-Key request, whose fingerprint walks the body', async () => {
        const hostile = `{"title":${'['.repeat(49_990)}${']'.repeat(49_990)}}`;

        const response = await api()
            .post('/notes')
            .set('Authorization', BEARER)
            .set('Content-Type', 'application/json')
            .set('Idempotency-Key', 'deep-body-1')
            .send(hostile);

        expect(response.status).toBe(400);
    });

    /**
     * One end-to-end statement that an ordinary route does not pollute the prototype. The ledger
     * path and the serializer are covered elsewhere; what was missing is the plain case, and it
     * is expected green — body schemas are strict (`z.strictObject`), so an unknown key is refused.
     */
    it('does not let a __proto__ key in a body reach Object.prototype', async () => {
        const response = await api()
            .post('/notes')
            .set('Authorization', BEARER)
            .set('Content-Type', 'application/json')
            .send('{"title":"t","body":"b","__proto__":{"polluted":true}}');

        expect(response.status).toBeLessThan(500);
        expect(asStub<{ polluted?: unknown }>({}).polluted).toBeUndefined();
    });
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
