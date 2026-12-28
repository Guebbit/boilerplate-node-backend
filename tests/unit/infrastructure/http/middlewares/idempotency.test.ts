/**
 * Unit tests for `idempotencyKey`'s fingerprint. The fingerprint's own bytes are not the point —
 * what has to hold is that two logically-equal bodies produce the SAME one and two different
 * ones do not. Asserted through the model call the middleware makes — its "public door" — with
 * `idempotency-model` mocked so no database is needed. Real-database behaviour — the
 * 409/422/replay outcomes — is covered in `tests/contract/idempotency.test.ts`.
 */

import { createHash } from 'node:crypto';
import { asStub } from '@tests/stub';
import { makeResponseStub } from '@tests/express';
import type { Request, Response } from 'express';

jest.mock('@infrastructure/http/middlewares/idempotency-model', () => ({
    idempotencyRecordModel: {
        create: jest.fn(),
        updateOne: jest.fn(() => ({ exec: () => Promise.resolve(undefined) })),
        findOne: jest.fn(() => ({ lean: () => ({ exec: () => Promise.resolve(null) }) }))
    }
}));

import { logger } from '@infrastructure/adapters/logger';
import { rejectResponse } from '@infrastructure/http/response';
import { idempotencyRecordModel } from '@infrastructure/http/middlewares/idempotency-model';
import {
    idempotencyKey,
    idempotencyKeyWithout,
    registerOutcomeUnknownSink,
    requireIdempotencyKey,
    settleIdempotencyMarks,
    type OutcomeUnknownSink
} from '@infrastructure/http/middlewares/idempotency';

/** Stands in for the ledger model's create. */
const create = idempotencyRecordModel.create as jest.Mock;

/** Stands in for the ledger model's updateOne. */
const updateOne = idempotencyRecordModel.updateOne as jest.Mock;

/** Stands in for the ledger model's findOne. */
const findOne = idempotencyRecordModel.findOne as jest.Mock;

/** Lets a pending promise chain (the mocked `create().then(...)`) settle before assertions run. */
const flush = () => new Promise((resolve) => setImmediate(resolve));

/** A minimal request carrying only what `idempotencyKey` reads. */
const makeRequest = (key: string | undefined, body: unknown, path = '/widgets') =>
    asStub<Request>({
        params: { id: 'subject-1' },
        caller: { scope: 'tenant', tenantId: 'tenant-1', id: 'staff-1' },
        header: (name: string) => (name.toLowerCase() === 'idempotency-key' ? key : undefined),
        method: 'POST',
        baseUrl: '',
        path,
        route: { path: '/widgets/:id' },
        body,
        ip: '127.0.0.1'
    });

/** The fingerprint `key-1` + `{ a: 1 }` produces, read back off a first claim. */
const fingerprintOfFirstClaim = async (): Promise<string> => {
    idempotencyKey(makeRequest('key-1', { a: 1 }), makeResponseStub(), jest.fn());
    await flush();
    return (create.mock.calls[0] as [{ fingerprint: string }])[0].fingerprint;
};

/** Collide once, against an in-flight record last touched `ageMs` ago. */
const collideWithInFlight = (fingerprint: string, ageMs: number) => {
    create.mockRejectedValueOnce({ code: 11_000 });
    findOne.mockReturnValueOnce({
        lean: () => ({
            exec: () =>
                Promise.resolve({
                    state: 'in_flight',
                    fingerprint,
                    updatedAt: new Date(Date.now() - ageMs)
                })
        })
    });
};

describe('idempotencyKey', () => {
    beforeEach(() => {
        create.mockReset();
        create.mockResolvedValue(undefined);
    });

    it("fingerprints identically regardless of the body's key order", async () => {
        const next = jest.fn();

        idempotencyKey(makeRequest('key-1', { a: 1, b: 2 }), makeResponseStub(), next);
        await flush();
        idempotencyKey(makeRequest('key-2', { b: 2, a: 1 }), makeResponseStub(), next);
        await flush();

        expect(create).toHaveBeenCalledTimes(2);
        const [[first], [second]] = create.mock.calls as [{ fingerprint: string }][];
        expect(first.fingerprint).toBe(second.fingerprint);
    });

    it("fingerprints identically regardless of a NESTED object's key order", async () => {
        /**
         * `idempotency.ts`'s own doc says `canonicalize` sorts keys recursively, not just at the
         * top level — this is the case that actually exercises the recursive half of that claim.
         */
        const next = jest.fn();

        idempotencyKey(
            makeRequest('key-1', { outer: { a: 1, b: 2 }, z: true }),
            makeResponseStub(),
            next
        );
        await flush();
        idempotencyKey(
            makeRequest('key-2', { outer: { b: 2, a: 1 }, z: true }),
            makeResponseStub(),
            next
        );
        await flush();

        const [[first], [second]] = create.mock.calls as [{ fingerprint: string }][];
        expect(first.fingerprint).toBe(second.fingerprint);
    });

    it('fingerprints differently when a value changes', async () => {
        const next = jest.fn();

        idempotencyKey(makeRequest('key-1', { a: 1 }), makeResponseStub(), next);
        await flush();
        idempotencyKey(makeRequest('key-2', { a: 2 }), makeResponseStub(), next);
        await flush();

        const [[first], [second]] = create.mock.calls as [{ fingerprint: string }][];
        expect(first.fingerprint).not.toBe(second.fingerprint);
    });

    it('never stores a bare hash of the body: a password in it is not guessable from a dump', async () => {
        const body = { email: 'a@b.c', password: 'hunter2hunter2' };
        const bare = createHash('sha256')
            .update(
                `POST /signup\n${JSON.stringify({ email: body.email, password: body.password })}`
            )
            .digest('hex');
        idempotencyKey(makeRequest('key-1', body, '/signup'), makeResponseStub(), jest.fn());
        await flush();
        const [[claim]] = create.mock.calls as [{ fingerprint: string }][];
        expect(claim.fingerprint).not.toBe(bare);
        expect(claim.fingerprint).toMatch(/^[\da-f]{64}$/);
    });

    it('fingerprints two resources behind one route template differently', async () => {
        /**
         * An empty-bodied write per resource, e.g. a refund of order A then order B: one
         * fingerprint for both would replay A's answer for B.
         */
        const next = jest.fn();

        idempotencyKey(makeRequest('key-1', {}, '/widgets/a'), makeResponseStub(), next);
        await flush();
        idempotencyKey(makeRequest('key-2', {}, '/widgets/b'), makeResponseStub(), next);
        await flush();

        const [[first], [second]] = create.mock.calls as [{ fingerprint: string }][];
        expect(first.fingerprint).not.toBe(second.fingerprint);
    });

    it('is a no-op — never touches the ledger, calls next() straight through — with no key', () => {
        const next = jest.fn();

        idempotencyKey(makeRequest(undefined, { a: 1 }), makeResponseStub(), next);

        expect(next).toHaveBeenCalledWith();
        expect(create).not.toHaveBeenCalled();
    });

    it('rejects a key outside the declared length/character class before touching the ledger', () => {
        const response = makeResponseStub();

        idempotencyKey(makeRequest('not a legal key!', { a: 1 }), response, jest.fn());

        expect(response.status).toHaveBeenCalledWith(422);
        expect(response.json).toHaveBeenCalledWith(
            expect.objectContaining({
                errors: [expect.objectContaining({ code: 'VALIDATION_ERROR' })]
            })
        );
        expect(create).not.toHaveBeenCalled();
    });

    it.each(['"abc', String.raw`"a\"b"`, '""', '"abc"x'])(
        'refuses the malformed quoted key %s with 422, before touching the ledger',
        (key) => {
            const response = makeResponseStub();

            idempotencyKey(makeRequest(key, { a: 1 }), response, jest.fn());

            expect(response.status).toHaveBeenCalledWith(422);
            expect(create).not.toHaveBeenCalled();
        }
    );

    it("claims the draft's quoted form under its inner value, the same record as the bare form", async () => {
        const next = jest.fn();

        idempotencyKey(makeRequest('"abc"', { a: 1 }), makeResponseStub(), next);
        idempotencyKey(makeRequest('abc', { a: 1 }), makeResponseStub(), next);
        await flush();

        expect(next).toHaveBeenCalledTimes(2);
        const keys = create.mock.calls.map((call) => (call[0] as { key: string }).key);
        expect(keys).toEqual(['abc', 'abc']);
    });

    /**
     * `canonicalize` (`@guebbit/js-toolkit` 2.2.0) drops an own `__proto__` key instead of
     * carrying it into the fingerprint — see `hasProtoKey`'s own doc in `idempotency.ts`. Refused
     * before the ledger is ever touched, the same shape as an invalid key above, rather than
     * silently computing a fingerprint that ignores part of the body.
     */
    it.each([
        ['at the top level', '{"__proto__":{"polluted":true},"a":1}'],
        ['nested inside the body', '{"nested":{"__proto__":{"polluted":true}}}'],
        ['inside an array element', '{"items":[{"__proto__":{"polluted":true}}]}']
    ])('refuses a body with __proto__ %s, before touching the ledger', (_label, json) => {
        const response = makeResponseStub();

        /**
         * Parsed from a JSON STRING, the way express's body parser actually produces
         * `request.body` — that is what gives `__proto__` an own key. A hand-written object
         * literal's `__proto__: {...}` sets the prototype instead, which this fixture must avoid.
         */
        const body: unknown = JSON.parse(json);

        idempotencyKey(makeRequest('key-1', body), response, jest.fn());

        expect(response.status).toHaveBeenCalledWith(422);
        expect(response.json).toHaveBeenCalledWith(
            expect.objectContaining({
                errors: [expect.objectContaining({ code: 'VALIDATION_ERROR' })]
            })
        );
        expect(create).not.toHaveBeenCalled();
    });

    it('runs normally for a body with a merely proto-LIKE key, never confusing it for the real one', async () => {
        const next = jest.fn();

        idempotencyKey(
            makeRequest('key-1', { protoype: 1, __proto_: 2 }),
            makeResponseStub(),
            next
        );
        await flush();

        expect(create).toHaveBeenCalledTimes(1);
    });

    /**
     * The collision branch is the NORMAL path for a retried request — a failure in its own lookup
     * must still answer through `next(error)` rather than leave the promise chain to reject
     * unhandled, which would hang the client's retry until its own timeout.
     */
    it('answers via next(error) when the replay lookup fails after a collision', async () => {
        const next = jest.fn();
        const duplicateKeyError = { code: 11_000 };
        const lookupError = new Error('replica set failover mid-read');
        create.mockRejectedValueOnce(duplicateKeyError);
        findOne.mockReturnValueOnce({ lean: () => ({ exec: () => Promise.reject(lookupError) }) });

        idempotencyKey(makeRequest('key-1', { a: 1 }), makeResponseStub(), next);
        await flush();
        await flush();

        expect(next).toHaveBeenCalledWith(lookupError);
    });

    /**
     * The vanished-record case: the row that caused the E11000 is gone by the time the lookup
     * reads it back — TTL reclaimed it in the window between the failed insert and this read.
     * The slot is genuinely open again, so this retries the create once rather than falling
     * through to an uncaptured `next()`.
     */
    it('retries the create once when the colliding record has already vanished, and succeeds', async () => {
        const next = jest.fn();
        create.mockRejectedValueOnce({ code: 11_000 });
        findOne.mockReturnValueOnce({ lean: () => ({ exec: () => Promise.resolve(null) }) });

        idempotencyKey(makeRequest('key-1', { a: 1 }), makeResponseStub(), next);
        await flush();
        await flush();

        /**
         * The retried create isn't rejected (the default mock from beforeEach), so this run
         * claims the key on its second attempt rather than running uncaptured.
         */
        expect(create).toHaveBeenCalledTimes(2);
        expect(next).toHaveBeenCalledWith();
    });

    it('gives up after one retry also finds nothing, running the handler uncaptured', async () => {
        const next = jest.fn();
        create.mockRejectedValueOnce({ code: 11_000 });
        create.mockRejectedValueOnce({ code: 11_000 });
        findOne.mockReturnValueOnce({ lean: () => ({ exec: () => Promise.resolve(null) }) });
        findOne.mockReturnValueOnce({ lean: () => ({ exec: () => Promise.resolve(null) }) });

        idempotencyKey(makeRequest('key-1', { a: 1 }), makeResponseStub(), next);
        await flush();
        await flush();
        await flush();

        /**
         * Retried exactly once, not indefinitely — the second vanished lookup gives up rather
         * than looping, and the request still proceeds (uncaptured) instead of hanging.
         */
        expect(create).toHaveBeenCalledTimes(2);
        expect(next).toHaveBeenCalledWith();
    });

    describe('an in-flight record', () => {
        it('answers 409 while the attempt holding the key may still be running', async () => {
            const fingerprint = await fingerprintOfFirstClaim();
            collideWithInFlight(fingerprint, 1000);
            const response = makeResponseStub();
            const next = jest.fn();

            idempotencyKey(makeRequest('key-1', { a: 1 }), response, next);
            await flush();
            await flush();

            expect(response.status).toHaveBeenCalledWith(409);
            expect(next).not.toHaveBeenCalled();
        });

        it('lets a retry take over a key whose attempt died long ago', async () => {
            const fingerprint = await fingerprintOfFirstClaim();
            collideWithInFlight(fingerprint, 60 * 60_000);
            updateOne.mockReturnValueOnce({ exec: () => Promise.resolve({ modifiedCount: 1 }) });
            const next = jest.fn();

            idempotencyKey(makeRequest('key-1', { a: 1 }), makeResponseStub(), next);
            await flush();
            await flush();

            expect(next).toHaveBeenCalledWith();
        });

        it('answers 409 to the retry that loses the race for a dead attempt', async () => {
            const fingerprint = await fingerprintOfFirstClaim();
            collideWithInFlight(fingerprint, 60 * 60_000);
            updateOne.mockReturnValueOnce({ exec: () => Promise.resolve({ modifiedCount: 0 }) });
            const response = makeResponseStub();
            const next = jest.fn();

            idempotencyKey(makeRequest('key-1', { a: 1 }), response, next);
            await flush();
            await flush();

            expect(response.status).toHaveBeenCalledWith(409);
            expect(next).not.toHaveBeenCalled();
        });
    });
});

/** A response that remembers the headers set on it, as far as the middleware reads them. */
const makeHeaderResponse = (initial: Record<string, string> = {}) => {
    const headers = new Map(Object.entries(initial).map(([k, v]) => [k.toLowerCase(), v]));
    return asStub<Response & { json: jest.Mock; status: jest.Mock; end: jest.Mock }>({
        statusCode: 503,
        getHeader: (name: string) => headers.get(name.toLowerCase()),
        set: jest.fn((name: string, value: string) => {
            headers.set(name.toLowerCase(), value);
        }),
        type: jest.fn((value: string) => {
            headers.set('content-type', value);
        }),
        location: jest.fn(),
        status: jest.fn().mockReturnThis(),
        json: jest.fn().mockReturnThis(),
        end: jest.fn().mockReturnThis()
    });
};

/** The `$set` of the latest ledger write. */
const lastStored = (): Record<string, unknown> =>
    (updateOne.mock.calls.at(-1) as [unknown, { $set: Record<string, unknown> }])[1].$set;

/**
 * Answer `body` through a route that keeps `secret` out of the ledger.
 *
 * @returns the response's own `json`, which the middleware wraps: what the caller was sent
 */
const answerNamingSecret = async (body: unknown) => {
    const response = makeHeaderResponse();
    response.statusCode = 201;
    const sent = response.json;

    idempotencyKeyWithout(['secret'])(makeRequest('key-1', { a: 1 }), response, jest.fn());
    await flush();
    response.json(body);
    return sent;
};

/** Stands in for a Mongoose document: its fields are reachable only through `toJSON`. */
class DocumentLike {
    /** The only door to the fields, as on a real document. */
    toJSON() {
        return { id: 'w1', secret: 'whsec_1' };
    }
}

describe('an answer that is stored and replayed', () => {
    beforeEach(() => {
        create.mockReset();
        create.mockResolvedValue(undefined);
        updateOne.mockClear();
    });

    it('stores the content type and the replayable headers with the body', async () => {
        const response = makeHeaderResponse({
            'Content-Type': 'application/problem+json; charset=utf-8',
            'WWW-Authenticate': 'Bearer',
            'Retry-After': '30',
            'X-Other': 'dropped'
        });

        idempotencyKey(makeRequest('key-1', { a: 1 }), response, jest.fn());
        await flush();
        response.json({ ok: false });

        const [, update] = updateOne.mock.calls.at(-1) as [
            unknown,
            { $set: Record<string, unknown> }
        ];
        expect(update.$set).toMatchObject({
            state: 'done',
            status: 503,
            contentType: 'application/problem+json; charset=utf-8',
            headers: { 'WWW-Authenticate': 'Bearer' }
        });
        // A stored 503 must not tell the client to retry later for the whole retention window.
        expect(update.$set.headers).not.toHaveProperty('Retry-After');
        expect(update.$set.headers).not.toHaveProperty('X-Other');
    });

    it('stores the ETag a write answered, so a replay can hand the same tag back', async () => {
        const response = makeHeaderResponse({ ETag: '"5.abc"' });
        response.statusCode = 200;

        idempotencyKey(makeRequest('key-1', { a: 1 }), response, jest.fn());
        await flush();
        response.json({ ok: true });

        const [, update] = updateOne.mock.calls.at(-1) as [
            unknown,
            { $set: Record<string, unknown> }
        ];
        expect(update.$set).toMatchObject({ headers: { ETag: '"5.abc"' } });
    });

    it('records a bodiless answer that ends without json, and only once', async () => {
        const response = makeHeaderResponse();
        response.statusCode = 202;

        idempotencyKey(makeRequest('key-1', { a: 1 }), response, jest.fn());
        await flush();
        response.end();

        expect(updateOne).toHaveBeenCalledTimes(1);
        const [, update] = updateOne.mock.calls.at(-1) as [
            unknown,
            { $set: Record<string, unknown> }
        ];
        expect(update.$set).toMatchObject({ state: 'done', status: 202, body: undefined });
    });

    it('does not record an answer that ends with a chunk, and warns', async () => {
        const response = makeHeaderResponse();
        response.statusCode = 200;
        const warn = jest.spyOn(logger, 'warn').mockImplementation(() => logger);

        idempotencyKey(makeRequest('key-1', { a: 1 }), response, jest.fn());
        await flush();
        response.end('plain text');

        expect(updateOne).not.toHaveBeenCalled();
        expect(warn).toHaveBeenCalledTimes(1);
        warn.mockRestore();
    });

    it('does not record an end that follows a flushed write', async () => {
        const response = makeHeaderResponse();
        Object.assign(response, { headersSent: true });
        const warn = jest.spyOn(logger, 'warn').mockImplementation(() => logger);

        idempotencyKey(makeRequest('key-1', { a: 1 }), response, jest.fn());
        await flush();
        response.end();

        expect(updateOne).not.toHaveBeenCalled();
        expect(warn).toHaveBeenCalledTimes(1);
        warn.mockRestore();
    });

    it('records json once, even though json ends with a chunk', async () => {
        const response = makeHeaderResponse();
        const warn = jest.spyOn(logger, 'warn').mockImplementation(() => logger);
        // Express's own json ends through `end(chunk)`; the stub stands in for that.
        response.json.mockImplementation(function (this: Response, body: unknown) {
            return this.end(JSON.stringify(body));
        });

        idempotencyKey(makeRequest('key-1', { a: 1 }), response, jest.fn());
        await flush();
        response.json({ ok: true });

        expect(updateOne).toHaveBeenCalledTimes(1);
        expect(warn).not.toHaveBeenCalled();
        warn.mockRestore();
    });

    it('replays a stored bodiless answer with end, not json', async () => {
        const fingerprint = await fingerprintOfFirstClaim();
        create.mockRejectedValueOnce({ code: 11_000 });
        findOne.mockReturnValueOnce({
            lean: () => ({
                exec: () => Promise.resolve({ state: 'done', fingerprint, status: 202 })
            })
        });
        const response = makeHeaderResponse();

        idempotencyKey(makeRequest('key-1', { a: 1 }), response, jest.fn());
        await flush();
        await flush();

        expect(response.status).toHaveBeenCalledWith(202);
        expect(response.end).toHaveBeenCalledTimes(1);
        expect(response.json).not.toHaveBeenCalled();
    });

    it('replays the stored content type and headers beside the body', async () => {
        const fingerprint = await fingerprintOfFirstClaim();
        create.mockRejectedValueOnce({ code: 11_000 });
        findOne.mockReturnValueOnce({
            lean: () => ({
                exec: () =>
                    Promise.resolve({
                        state: 'done',
                        fingerprint,
                        status: 503,
                        body: { stored: true },
                        contentType: 'application/problem+json; charset=utf-8',
                        headers: { 'WWW-Authenticate': 'Bearer' }
                    })
            })
        });
        const response = makeHeaderResponse();

        idempotencyKey(makeRequest('key-1', { a: 1 }), response, jest.fn());
        await flush();
        await flush();

        expect(response.getHeader('content-type')).toBe('application/problem+json; charset=utf-8');
        expect(response.getHeader('www-authenticate')).toBe('Bearer');
        expect(response.status).toHaveBeenCalledWith(503);
        expect(response.json).toHaveBeenCalledWith({ stored: true });
    });

    it('replays the ETag the first answer carried', async () => {
        const fingerprint = await fingerprintOfFirstClaim();
        create.mockRejectedValueOnce({ code: 11_000 });
        findOne.mockReturnValueOnce({
            lean: () => ({
                exec: () =>
                    Promise.resolve({
                        state: 'done',
                        fingerprint,
                        status: 200,
                        body: { stored: true },
                        headers: { ETag: '"5.abc"' }
                    })
            })
        });
        const response = makeHeaderResponse();

        idempotencyKey(makeRequest('key-1', { a: 1 }), response, jest.fn());
        await flush();
        await flush();

        expect(response.getHeader('etag')).toBe('"5.abc"');
    });

    it.each([
        ['an object literal', { id: 'w1', secret: 'whsec_1' }],
        [
            'an object with no prototype',
            Object.assign(Object.create(null) as object, { id: 'w1', secret: 'whsec_1' })
        ]
    ])(
        'stores the answer without the fields the route names, and sends them to the first caller: %s',
        async (_label, answer) => {
            const sent = await answerNamingSecret(answer);

            expect(lastStored().body).toStrictEqual({ id: 'w1' });
            expect(sent).toHaveBeenCalledWith(answer);
            expect(answer).toHaveProperty('secret', 'whsec_1');
        }
    );

    it('names top-level fields only: one of the same name deeper is stored', async () => {
        await answerNamingSecret({ id: 'w1', secret: 'whsec_1', nested: { secret: 'kept' } });

        expect(lastStored().body).toStrictEqual({ id: 'w1', nested: { secret: 'kept' } });
    });

    it('leaves the named fields out after a takeover too', async () => {
        const fingerprint = await fingerprintOfFirstClaim();
        collideWithInFlight(fingerprint, 60 * 60_000);
        updateOne.mockReturnValueOnce({ exec: () => Promise.resolve({ modifiedCount: 1 }) });
        const response = makeHeaderResponse();

        idempotencyKeyWithout(['secret'])(makeRequest('key-1', { a: 1 }), response, jest.fn());
        await flush();
        await flush();
        response.json({ id: 'w1', secret: 'whsec_1' });

        expect(lastStored().body).toStrictEqual({ id: 'w1' });
    });

    it.each([
        ['a document', new DocumentLike()],
        ['an array of documents', [new DocumentLike()]],
        ['a string', 'whsec_1']
    ])(
        'stores no body at all when the answer is not an object literal: %s',
        async (_label, answer) => {
            const error = jest.spyOn(logger, 'error').mockImplementation(() => logger);

            const sent = await answerNamingSecret(answer);

            expect(sent).toHaveBeenCalledWith(answer);
            const stored = lastStored();
            expect(stored).toMatchObject({ state: 'done', status: 201 });
            expect(stored.body).toBeUndefined();
            expect(error).toHaveBeenCalledTimes(1);
            expect(error).toHaveBeenCalledWith(
                expect.objectContaining({
                    key: 'key-1',
                    message: expect.stringContaining('the answer is not an object literal')
                })
            );
            error.mockRestore();

            // The repeat: the status with no body, and the handler does not run a second time.
            const [[{ fingerprint }]] = create.mock.calls as [{ fingerprint: string }][];
            create.mockRejectedValueOnce({ code: 11_000 });
            findOne.mockReturnValueOnce({
                lean: () => ({ exec: () => Promise.resolve({ ...stored, fingerprint }) })
            });
            const repeat = makeHeaderResponse();
            const next = jest.fn();

            idempotencyKeyWithout(['secret'])(makeRequest('key-1', { a: 1 }), repeat, next);
            await flush();
            await flush();

            expect(repeat.status).toHaveBeenCalledWith(201);
            expect(repeat.end).toHaveBeenCalledTimes(1);
            expect(repeat.json).not.toHaveBeenCalled();
            expect(next).not.toHaveBeenCalled();
        }
    );

    it('records a bodiless answer of such a route without an error line', async () => {
        const error = jest.spyOn(logger, 'error').mockImplementation(() => logger);
        const response = makeHeaderResponse();
        response.statusCode = 202;

        idempotencyKeyWithout(['secret'])(makeRequest('key-1', { a: 1 }), response, jest.fn());
        await flush();
        response.end();

        expect(lastStored()).toMatchObject({ state: 'done', status: 202, body: undefined });
        expect(error).not.toHaveBeenCalled();
        error.mockRestore();
    });

    it('records an answer of null from such a route as it is, without an error line', async () => {
        const error = jest.spyOn(logger, 'error').mockImplementation(() => logger);

        const sent = await answerNamingSecret(null);

        expect(sent).toHaveBeenCalledWith(null);
        expect(lastStored()).toMatchObject({ state: 'done', status: 201, body: null });
        expect(error).not.toHaveBeenCalled();
        error.mockRestore();
    });

    it('stores a refusal whole', async () => {
        const response = makeResponseStub();
        Object.assign(response, { statusCode: 422 });

        idempotencyKeyWithout(['secret'])(makeRequest('key-1', { a: 1 }), response, jest.fn());
        await flush();
        rejectResponse(response, 422, ['bad address']);

        expect(lastStored().body).toMatchObject({
            status: 422,
            errors: [expect.objectContaining({ message: 'bad address' })]
        });
    });

    it('is named for the route walks that look for the key claim by name', () => {
        expect(idempotencyKeyWithout(['secret']).name).toBe('idempotencyKey');
    });

    it('stores the whole answer when the route names nothing', async () => {
        const response = makeHeaderResponse();
        response.statusCode = 201;

        idempotencyKey(makeRequest('key-1', { a: 1 }), response, jest.fn());
        await flush();
        response.json({ id: 'w1', secret: 'whsec_1' });

        expect(lastStored().body).toStrictEqual({ id: 'w1', secret: 'whsec_1' });
    });
});

/** The route's own mark, as `routes.ts` passes it. */
const REFUND = { operation: 'refund', subjectParam: 'id' } as const;

/** The do-not-retry handler for {@link REFUND}. */
const requireKey = requireIdempotencyKey(REFUND);

describe('requireIdempotencyKey', () => {
    beforeEach(() => {
        create.mockReset();
        create.mockResolvedValue(undefined);
    });

    it('answers 400 IDEMPOTENCY_KEY_REQUIRED and never reaches the handler without the header', async () => {
        const next = jest.fn();
        const response = makeResponseStub();

        requireKey(makeRequest(undefined, { a: 1 }), response, next);
        await flush();

        expect(response.status).toHaveBeenCalledWith(400);
        expect(response.json).toHaveBeenCalledWith(
            expect.objectContaining({
                errors: [expect.objectContaining({ code: 'IDEMPOTENCY_KEY_REQUIRED' })]
            })
        );
        expect(next).not.toHaveBeenCalled();
        expect(create).not.toHaveBeenCalled();
    });

    it('claims the key and runs the handler when the header is present, like idempotencyKey', async () => {
        const next = jest.fn();

        requireKey(makeRequest('key-1', { a: 1 }), makeResponseStub(), next);
        await flush();

        expect(create).toHaveBeenCalledTimes(1);
        expect(next).toHaveBeenCalledTimes(1);
    });

    it('still refuses a malformed key with 422, not 400', async () => {
        const response = makeResponseStub();

        requireKey(makeRequest('bad key!', {}), response, jest.fn());
        await flush();

        expect(response.status).toHaveBeenCalledWith(422);
    });

    it('is named for the route walks that look for the key claim by name', () => {
        expect(requireKey.name).toBe('requireIdempotencyKey');
    });

    it('leaves Retry-After off a 503 answered through it, and keeps it on any other route', async () => {
        const doNotRetry = makeResponseStub();
        const ordinary = makeResponseStub();
        requireKey(makeRequest('key-1', {}), doNotRetry, jest.fn());
        await flush();

        rejectResponse(doNotRetry, 503, ['down']);
        rejectResponse(ordinary, 503, ['down']);

        expect(doNotRetry.hasHeader('Retry-After')).toBe(false);
        expect(ordinary.hasHeader('Retry-After')).toBe(true);
    });
});

describe('a do-not-retry key whose lease ran out', () => {
    const OLD = 60 * 60_000;
    const sink: jest.MockedFunction<OutcomeUnknownSink> = jest.fn();

    beforeEach(() => {
        create.mockReset();
        create.mockResolvedValue(undefined);
        updateOne.mockClear();
        sink.mockReset();
        registerOutcomeUnknownSink(sink);
    });

    /** Collide with an abandoned in-flight record of the same request, first attempt an hour ago. */
    const collideWithAbandoned = async () => {
        const fingerprint = await fingerprintOfFirstClaim();
        create.mockReset();
        create.mockRejectedValueOnce({ code: 11_000 });
        findOne.mockReturnValueOnce({
            lean: () => ({
                exec: () =>
                    Promise.resolve({
                        state: 'in_flight',
                        fingerprint,
                        createdAt: new Date(Date.now() - OLD),
                        updatedAt: new Date(Date.now() - OLD)
                    })
            })
        });
    };

    it('answers 409 outcome unknown, never runs the handler, and tells staff once', async () => {
        await collideWithAbandoned();
        updateOne.mockReturnValueOnce({ exec: () => Promise.resolve({ modifiedCount: 1 }) });
        const response = makeResponseStub();
        // The ledger wraps `json` to store the answer; keep the recording mock to read it back.
        const sentJson = response.json;
        const next = jest.fn();

        requireKey(makeRequest('key-1', { a: 1 }), response, next);
        await flush();
        await flush();

        expect(next).not.toHaveBeenCalled();
        expect(response.status).toHaveBeenCalledWith(409);
        expect(sentJson).toHaveBeenCalledWith(
            expect.objectContaining({
                errors: [expect.objectContaining({ code: 'IDEMPOTENCY_OUTCOME_UNKNOWN' })]
            })
        );
        expect(sink).toHaveBeenCalledTimes(1);
        expect(sink).toHaveBeenCalledWith(
            expect.objectContaining({
                tenantId: 'tenant-1',
                operation: 'refund',
                subjectId: 'subject-1',
                recordId: 'staff-1:key-1'
            })
        );
        expect(sink.mock.calls[0][0].since.getTime()).toBeLessThan(Date.now() - OLD + 1000);
    });

    it.each([
        [
            'an id typed in capitals reaches the sink in its stored spelling',
            'AB12CD34EF56AB12CD34EF56',
            'ab12cd34ef56ab12cd34ef56'
        ],
        ['a malformed id reaches the sink as sent', 'Subject-ABC', 'Subject-ABC']
    ])('%s', async (_name, typed, expected) => {
        await collideWithAbandoned();
        updateOne.mockReturnValueOnce({ exec: () => Promise.resolve({ modifiedCount: 1 }) });
        const request = Object.assign(makeRequest('key-1', { a: 1 }), { params: { id: typed } });

        requireKey(request, makeResponseStub(), jest.fn());
        await flush();
        await flush();

        expect(sink).toHaveBeenCalledWith(expect.objectContaining({ subjectId: expected }));
    });

    it('stores the unknown, so a later retry replays it instead of taking over again', async () => {
        await collideWithAbandoned();
        updateOne.mockReturnValueOnce({ exec: () => Promise.resolve({ modifiedCount: 1 }) });
        const response = makeResponseStub();
        Object.assign(response, { statusCode: 409 });

        requireKey(makeRequest('key-1', { a: 1 }), response, jest.fn());
        await flush();
        await flush();

        const [, update] = updateOne.mock.calls.at(-1) as [
            unknown,
            { $set: Record<string, unknown> }
        ];
        expect(update.$set).toMatchObject({ state: 'done', status: 409 });
        expect(update.$set.body).toMatchObject({
            errors: [expect.objectContaining({ code: 'IDEMPOTENCY_OUTCOME_UNKNOWN' })]
        });
    });

    it('does not tell staff, nor run anything, for the retry that loses the race', async () => {
        await collideWithAbandoned();
        updateOne.mockReturnValueOnce({ exec: () => Promise.resolve({ modifiedCount: 0 }) });
        const response = makeResponseStub();
        const next = jest.fn();

        requireKey(makeRequest('key-1', { a: 1 }), response, next);
        await flush();
        await flush();

        expect(response.json).toHaveBeenCalledWith(
            expect.objectContaining({
                errors: [expect.objectContaining({ code: 'IDEMPOTENCY_IN_FLIGHT' })]
            })
        );
        expect(next).not.toHaveBeenCalled();
        expect(sink).not.toHaveBeenCalled();
    });

    it('still answers 409 when the sink throws', async () => {
        await collideWithAbandoned();
        updateOne.mockReturnValueOnce({ exec: () => Promise.resolve({ modifiedCount: 1 }) });
        sink.mockImplementation(() => {
            throw new Error('inbox down');
        });
        const error = jest.spyOn(logger, 'error').mockImplementation(() => logger);
        const response = makeResponseStub();

        requireKey(makeRequest('key-1', { a: 1 }), response, jest.fn());
        await flush();
        await flush();

        expect(response.status).toHaveBeenCalledWith(409);
        expect(error).toHaveBeenCalled();
        error.mockRestore();
    });

    it('answers 409 in flight, not an uncaptured run, when the record vanishes twice', async () => {
        const next = jest.fn();
        create.mockRejectedValueOnce({ code: 11_000 });
        create.mockRejectedValueOnce({ code: 11_000 });
        findOne.mockReturnValueOnce({ lean: () => ({ exec: () => Promise.resolve(null) }) });
        findOne.mockReturnValueOnce({ lean: () => ({ exec: () => Promise.resolve(null) }) });
        const response = makeResponseStub();

        requireKey(makeRequest('key-1', { a: 1 }), response, next);
        await flush();
        await flush();
        await flush();

        expect(response.status).toHaveBeenCalledWith(409);
        expect(next).not.toHaveBeenCalled();
    });

    it('logs at error when the done-mark of a do-not-retry key cannot be written', async () => {
        updateOne.mockReturnValueOnce({
            exec: () => Promise.reject(new Error('primary stepped down'))
        });
        const error = jest.spyOn(logger, 'error').mockImplementation(() => logger);
        const response = makeHeaderResponse();
        response.statusCode = 201;

        requireKey(makeRequest('key-1', { a: 1 }), response, jest.fn());
        await flush();
        response.json({ ok: true });
        await flush();

        expect(error).toHaveBeenCalledTimes(1);
        error.mockRestore();
    });
});

describe('settleIdempotencyMarks', () => {
    beforeEach(() => {
        create.mockReset();
        create.mockResolvedValue(undefined);
    });

    it('waits for a done-mark still being written, and resolves at once when none is', async () => {
        await settleIdempotencyMarks(1000);

        let finish: (value: undefined) => void = () => undefined;
        updateOne.mockReturnValueOnce({
            exec: () =>
                new Promise<undefined>((resolve) => {
                    finish = resolve;
                })
        });
        const response = makeHeaderResponse();
        idempotencyKey(makeRequest('key-1', { a: 1 }), response, jest.fn());
        await flush();
        response.json({ ok: true });

        let settled = false;
        const settling = settleIdempotencyMarks(5000).then(() => {
            settled = true;
        });
        await flush();
        expect(settled).toBe(false);

        finish(undefined);
        await settling;
        expect(settled).toBe(true);
    });
});
