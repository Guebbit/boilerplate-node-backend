/**
 * HTTP error types — `src/infrastructure/http/errors.ts`.
 *
 * `databaseErrorInterpreter` maps a driver or Mongoose error onto a `[httpCode, message]` tuple,
 * and `rejectDatabaseError` turns that into a response. Between them they decide whether a
 * failure is the client's fault or the server's, which is the difference between a 4xx a client
 * can act on and a 500 that pages someone. Three of its branches exist because a real request
 * produced the wrong one: a malformed id answered 500 on a PUBLIC endpoint and echoed the
 * driver's prose into the body.
 */

import { asStub } from '@tests/stub';
import {
    ConflictError,
    SessionEndedError,
    databaseErrorInterpreter,
    isInfrastructureError,
    rejectDatabaseEnvelope,
    rejectDatabaseError
} from '@infrastructure/http/errors';
import { logger } from '@infrastructure/adapters/logger';
import { PreconditionFailedError } from '@infrastructure/persistence/versioning';
import { ServiceBusyError } from '@infrastructure/runtime/busy';
import type { CastError } from 'mongoose';
import { ClientClosedError } from 'redis';
import { makeResponseStub } from '@tests/express';
import { SpanStatusCode, trace, type Span } from '@opentelemetry/api';
import { queryTimeoutsTotal } from '@infrastructure/observability/metrics-database';

jest.mock('@infrastructure/adapters/logger', () => ({
    __esModule: true,
    logger: {
        log: jest.fn(),
        info: jest.fn(),
        warn: jest.fn(),
        error: jest.fn()
    }
}));

/** The logger, mocked so cases can assert what was logged. */
const mockedLogger = logger as jest.Mocked<typeof logger>;

/** A CastError-shaped object: `kind` as an own property is the discriminator. */
const makeCastError = (): CastError =>
    asStub<CastError>(
        Object.assign(new Error('Cast to ObjectId failed for value "abc" at path "_id"'), {
            kind: 'ObjectId',
            path: '_id',
            value: 'abc'
        })
    );

describe('databaseErrorInterpreter', () => {
    it('maps an ordinary Error to a 500 carrying its message', () => {
        const result = databaseErrorInterpreter(new Error('connection reset'));

        expect(result).toEqual([500, 'connection reset']);
    });

    it('substitutes a placeholder when the Error carries an empty message', () => {
        /**
         * `||` rather than `??` on purpose: '' must fall through, or the client receives a
         * failure envelope with no message at all.
         */
        // eslint-disable-next-line unicorn/error-message -- the empty message is the input under test
        const result = databaseErrorInterpreter(new Error(''));

        expect(result).toEqual([500, 'Unknown error']);
    });

    it('discriminates on an OWN `kind` property, not an inherited one', () => {
        /**
         * `Object.prototype.hasOwnProperty.call(...)` is used so an object that merely inherits
         * `kind` is not mistaken for a CastError.
         */
        const inheritsKind = Object.create({ kind: 'ObjectId' }) as Error;
        Object.assign(inheritsKind, { message: 'inherited, not own' });

        expect(databaseErrorInterpreter(inheritsKind)).toEqual([500, 'inherited, not own']);
    });

    /**
     * A CastError means the same thing to a client as a BSONError — "that is not a usable id" —
     * so both answer 422.
     *
     * The cases below pin the tuple against the two fields the error itself carries, because
     * deriving either from them is the tempting mistake: `message` is prose, so a status parsed
     * out of it is NaN, and `res.status(NaN)` throws inside Express — turning a client error into
     * a 500. `kind` is a schema type name, not a sentence anyone can act on.
     */
    describe('CastError branch', () => {
        it('answers 422, the status the affected endpoints document', () => {
            const [status] = databaseErrorInterpreter(makeCastError());

            expect(status).toBe(422);
        });

        it('never yields NaN, which Express turns into a 500 when passed to res.status()', () => {
            const [status] = databaseErrorInterpreter(makeCastError());

            expect(Number.isNaN(status)).toBe(false);
        });

        it('does not leak the schema type name as the message', () => {
            /**
             * `kind` is 'ObjectId' — internal detail describing how ids are built, and not a
             * sentence anyone can act on.
             */
            const [, message] = databaseErrorInterpreter(makeCastError());

            expect(message).not.toBe('ObjectId');
        });

        it('ignores any number that happens to lead the prose message', () => {
            /**
             * Reading the status out of the message text would let a Mongoose message starting
             * with a number silently become the HTTP status — the behaviour this refuses.
             */
            const castError = asStub<CastError>(
                Object.assign(new Error('404 not castable'), {
                    kind: 'ObjectId'
                })
            );

            expect(databaseErrorInterpreter(castError)).toEqual([422, 'Invalid identifier']);
        });
    });
});

/** A driver duplicate-key error: the numeric `code` is the discriminator, never the message. */
const makeDuplicateKeyError = () =>
    Object.assign(
        new Error('E11000 duplicate key error collection: app.users index: users_email'),
        {
            code: 11_000
        }
    );

/**
 * A Mongoose ValidationError-shaped object: identified by `name`, carrying no `kind`.
 *
 * The real one enumerates the failing paths in `message` and repeats them in `errors`, which is
 * exactly the content the branch must not echo — so the fixture carries a representative message.
 */
const makeValidationError = () =>
    Object.assign(new Error('Locale validation failed: name: Path `name` is required.'), {
        name: 'ValidationError'
    });

/** A BSONError-shaped object: identified by `name`, and carrying no `kind`. */
const makeBsonError = () =>
    Object.assign(new Error('input must be a 24 character hex string, 12 byte Uint8Array'), {
        name: 'BSONError'
    });

describe('duplicate-key branch', () => {
    it('answers 409, which is what makes `unique: true` safe to declare', () => {
        /**
         * Without this branch, closing the signup race converts a duplicate account into a 500 —
         * trading a data bug for an availability bug.
         */
        expect(databaseErrorInterpreter(makeDuplicateKeyError())).toEqual([409, 'Already exists']);
    });

    it('does not echo the driver message, which contains user data', () => {
        /**
         * E11000's text carries the duplicated value — an email address, on the index that
         * produces this in practice.
         */
        const [, message] = databaseErrorInterpreter(makeDuplicateKeyError());

        expect(message).not.toContain('users_email');
        expect(message).not.toContain('E11000');
    });
});

describe('BSONError branch', () => {
    it('answers 422 rather than falling through to the catch-all 500', () => {
        /**
         * Without this branch the case is reachable WITHOUT A TOKEN: `POST /products/search` is
         * public and takes an `id` filter, so `{"id": ""}` produces a server error.
         *
         * The fixture is a plain Error carrying `name: 'BSONError'`, and that is the contract:
         * the branch matches on the NAME, never on `instanceof`. `bson` arrives as a transitive
         * dependency of two different packages, so an identity check against the wrong copy
         * returns false and the branch goes dead with nothing to show for it.
         */
        expect(databaseErrorInterpreter(makeBsonError())).toEqual([422, 'Invalid identifier']);
    });

    it('does not leak how ids are encoded', () => {
        const [, message] = databaseErrorInterpreter(makeBsonError());

        expect(message).not.toContain('24 character hex');
    });
});

describe('ValidationError branch', () => {
    it('answers 422 rather than falling through to the catch-all 500', () => {
        /**
         * A schema validator that refused a write is describing the REQUEST. Without this branch
         * `POST /locales` answered 500 to a display name of one space: `minLength: 1` in the
         * contract is satisfied by `' '`, the schema's `trim` reduces it to `''`, and `required`
         * refuses it — a stray space reported as a server fault, on an admin route.
         */
        expect(databaseErrorInterpreter(makeValidationError())).toEqual([422, 'Invalid request']);
    });

    it('matches on the name, never on instanceof', () => {
        /**
         * Same contract as the BSONError branch above, for the same reason: a second copy of the
         * package in the tree makes an identity check silently false and the branch dead.
         */
        const notMongoose = Object.assign(new Error('something else'), { name: 'ValidationError' });

        expect(databaseErrorInterpreter(notMongoose)).toEqual([422, 'Invalid request']);
    });

    it('does not echo the failing paths, which carry user data and describe the schema', () => {
        const [, message] = databaseErrorInterpreter(makeValidationError());

        expect(message).not.toContain('name');
        expect(message).not.toContain('Locale validation failed');
    });

    it('leaves an unrecognised error on the 500, which is what makes the branches meaningful', () => {
        /**
         * The catch-all still has to be reachable: a genuine server failure must not be reported
         * as the caller's fault just because the interpreter grew another 4xx.
         */
        expect(databaseErrorInterpreter(new Error('connection reset'))).toEqual([
            500,
            'connection reset'
        ]);
    });
});

describe('ConflictError branch', () => {
    it('answers 409 with the subclass message — a module raises its OWN subclass', () => {
        /**
         * `access`'s `AccessInvariantError` is today's one caller; a bare `ConflictError` fixture
         * here is the honest unit — `infrastructure` never imports `access` to build one.
         */
        class ModuleOwnedConflict extends ConflictError {}

        expect(databaseErrorInterpreter(new ModuleOwnedConflict('role not declared'))).toEqual([
            409,
            'role not declared'
        ]);
    });

    it('matches on instanceof, never on a `name` string a module happens to have chosen', () => {
        /**
         * The opposite contract from BSONError/ValidationError above, and deliberately so: this
         * class has exactly one copy (defined here, in infrastructure), so `instanceof` is safe —
         * a same-shaped error that never extended it must NOT be mistaken for one.
         */
        const sameShapeButNotASubclass = Object.assign(new Error('role not declared'), {
            name: 'AccessInvariantError'
        });

        expect(databaseErrorInterpreter(sameShapeButNotASubclass)).toEqual([
            500,
            'role not declared'
        ]);
    });

    it('falls back to a generic message on an empty message, same as the catch-all', () => {
        class EmptyMessageConflict extends ConflictError {}

        expect(databaseErrorInterpreter(new EmptyMessageConflict(''))).toEqual([
            409,
            'Unknown error'
        ]);
    });
});

describe('SessionEndedError branch', () => {
    it('answers 401 with its own message, and a subclass the same', () => {
        class ModuleOwnedEnd extends SessionEndedError {}

        expect(databaseErrorInterpreter(new SessionEndedError())).toEqual([
            401,
            'The session ended while the request was running'
        ]);
        expect(databaseErrorInterpreter(new ModuleOwnedEnd('proof is stale'))).toEqual([
            401,
            'proof is stale'
        ]);
    });

    it('sends the plain 401 and logs the message as a warning, through the response door', () => {
        const response = makeResponseStub();

        rejectDatabaseError(response, 'changePassword', new SessionEndedError('proof is stale'));

        expect(response.status).toHaveBeenCalledWith(401);
        expect(JSON.stringify(response.json.mock.calls[0][0])).not.toContain('proof is stale');
        expect(mockedLogger.warn).toHaveBeenCalledWith(
            'changePassword - proof is stale',
            expect.objectContaining({ status: 401 })
        );
        expect(mockedLogger.error).not.toHaveBeenCalled();
    });

    it('answers a 401 envelope through the other door', () => {
        expect(rejectDatabaseEnvelope('login', new SessionEndedError())).toMatchObject({
            status: 401
        });
    });
});

describe('PreconditionFailedError branch', () => {
    it("answers 412: the caller's If-Match no longer describes the row", () => {
        expect(databaseErrorInterpreter(new PreconditionFailedError())).toEqual([
            412,
            'Precondition failed'
        ]);
    });

    it('answers the PRECONDITION_FAILED code through the envelope', () => {
        expect(
            rejectDatabaseEnvelope('replaceProduct', new PreconditionFailedError())
        ).toMatchObject({
            status: 412,
            errors: [{ code: 'PRECONDITION_FAILED' }]
        });
    });
});

/**
 * `.catch()`'s parameter is `unknown`, not `Error` — JS lets code `throw` or `reject()` anything.
 * `Object.prototype.hasOwnProperty.call(null, …)` throws outright, so a rejection that is not an
 * object has to be turned away before the first branch runs, not read into one of them.
 */
describe('a rejection that is not Error-shaped at all', () => {
    it.each([
        ['null', null],
        ['undefined', undefined],
        ['a bare string', 'boom'],
        ['a number', 42]
    ])('falls back to 500/Unknown error for %s, rather than throwing', (_label, value) => {
        expect(databaseErrorInterpreter(value)).toEqual([500, 'Unknown error']);
    });

    it('rejectDatabaseError answers 500 instead of throwing inside the interpreter', () => {
        const response = makeResponseStub();

        expect(() => rejectDatabaseError(response, 'getProducts', null)).not.toThrow();

        expect(response.status).toHaveBeenCalledWith(500);
    });
});

describe('rejectDatabaseError', () => {
    it('sends the status the interpreter chose, not a hardcoded 500', () => {
        const response = makeResponseStub();

        rejectDatabaseError(response, 'getProducts', makeBsonError());

        expect(response.status).toHaveBeenCalledWith(422);
    });

    it('answers with the status-derived title, naming neither the handler nor the driver', () => {
        const response = makeResponseStub();

        rejectDatabaseError(response, 'getProducts', makeBsonError());

        expect(response.json).toHaveBeenCalledWith(
            expect.objectContaining({ title: 'Unprocessable Content', status: 422 })
        );
    });

    it('logs the operation and the interpreter detail, which the response no longer carries', () => {
        /**
         * The detail is not dropped, it is relocated. Both halves are developer-facing — the
         * operation name is internal layout, the detail describes the driver — and the log line is
         * where an operator can act on them and a stranger cannot. This is what makes it safe for
         * the response body above to say only 'Unprocessable Content'.
         */
        const response = makeResponseStub();
        const error = makeBsonError();

        rejectDatabaseError(response, 'getProducts', error);

        // `warn`, not `error`: a 422 is the request's fault, not a server failure worth paging.
        expect(mockedLogger.warn).toHaveBeenCalledWith('getProducts - Invalid identifier', {
            status: 422,
            error
        });
        expect(mockedLogger.error).not.toHaveBeenCalled();
    });

    it('keeps a 5xx driver message out of the response entirely', () => {
        // A 5xx detail describes internals: free reconnaissance in a body, useful in a log.
        const response = makeResponseStub();
        const error = new Error('connection reset to shard-02');

        rejectDatabaseError(response, 'getProducts', error);

        expect(response.status).toHaveBeenCalledWith(500);
        expect(response.json).toHaveBeenCalledWith(
            expect.objectContaining({ title: 'Internal Server Error', status: 500 })
        );
        expect(JSON.stringify(response.json.mock.calls[0][0])).not.toContain('shard-02');
        /**
         * `error`, not `warn`: this is the genuine server fault the split exists to still page on.
         * The headline names the class, never the message: the logger scrubs the `error` itself.
         */
        expect(mockedLogger.error).toHaveBeenCalledWith('getProducts - Error', {
            status: 500,
            error
        });
        expect(mockedLogger.warn).not.toHaveBeenCalled();
    });

    it('carries the request id the middleware put on the response', () => {
        const response = makeResponseStub();
        response.setHeader('x-request-id', '3f2b8c1e-5d4a-4e6b-9c7d-1a2b3c4d5e6f');

        rejectDatabaseError(response, 'getProducts', new Error('boom'));

        expect(mockedLogger.error).toHaveBeenCalledWith(
            'getProducts - Error',
            expect.objectContaining({ requestId: '3f2b8c1e-5d4a-4e6b-9c7d-1a2b3c4d5e6f' })
        );
    });

    it('logs a duplicate-key 409 at warn, the same as any other 4xx', () => {
        const response = makeResponseStub();
        const error = makeDuplicateKeyError();

        rejectDatabaseError(response, 'createUser', error);

        expect(mockedLogger.warn).toHaveBeenCalledWith('createUser - Already exists', {
            status: 409,
            error
        });
        expect(mockedLogger.error).not.toHaveBeenCalled();
    });

    it('never puts the driver message in the user-facing errors array', () => {
        /**
         * `errors[]` is the translated, user-facing array by this repo's convention. The
         * driver's prose is neither.
         */
        const response = makeResponseStub();

        rejectDatabaseError(response, 'getProducts', new Error('connection reset to shard-02'));

        const body = response.json.mock.calls[0]![0] as { errors: unknown[] };
        expect(JSON.stringify(body.errors)).not.toContain('shard-02');
    });
});

/** A Mongo/Mongoose topology error: identified by `name`, carrying no `kind` or `code`. */
const makeConnectionError = () =>
    Object.assign(new Error('connection <monitor> to 127.0.0.1:27017 closed'), {
        name: 'MongoServerSelectionError'
    });

/** A node-redis connection error, as the client really throws it. */
const makeRedisError = () => new ClientClosedError();

describe('isInfrastructureError', () => {
    it('recognises a Mongo connection failure', () => {
        expect(isInfrastructureError(makeConnectionError())).toBe(true);
    });

    it('recognises a Redis connection failure', () => {
        expect(isInfrastructureError(makeRedisError())).toBe(true);
    });

    it('reads a full bounded queue as the server being temporarily unable, too', () => {
        expect(isInfrastructureError(new ServiceBusyError('queue full'))).toBe(true);
    });

    it('is false for a request-shape error, and for nothing at all', () => {
        expect(isInfrastructureError(makeBsonError())).toBe(false);
        expect(isInfrastructureError(undefined)).toBe(false);
    });
});

/** What mongod answers when a query runs past `maxTimeMS`: code 50, `MaxTimeMSExpired`. */
const makeQueryTimeoutError = () =>
    Object.assign(new Error('operation exceeded time limit'), {
        code: 50,
        codeName: 'MaxTimeMSExpired'
    });

/** The `query_timeouts_total` series' current value. */
const timeoutCount = () =>
    queryTimeoutsTotal.get().then(({ values }) => values.find(() => true)?.value ?? 0);

describe('query-timeout branch', () => {
    it('reads a killed query as the server being temporarily unable', () => {
        expect(isInfrastructureError(makeQueryTimeoutError())).toBe(true);
    });

    it("answers 503 with its own detail, not the outage's and not the catch-all 500", () => {
        expect(databaseErrorInterpreter(makeQueryTimeoutError())).toEqual([503, 'Query timed out']);
    });

    it("answers QUERY_TIMEOUT with a Retry-After hint from a controller's catch", () => {
        const response = makeResponseStub();
        const setHeader = jest.fn();
        Object.assign(response, { setHeader });

        rejectDatabaseError(response, 'getProducts', makeQueryTimeoutError());

        expect(response.status).toHaveBeenCalledWith(503);
        expect(setHeader).toHaveBeenCalledWith('Retry-After', expect.any(String));
        expect(response.json).toHaveBeenCalledWith(
            expect.objectContaining({
                errors: [expect.objectContaining({ code: 'QUERY_TIMEOUT' })]
            })
        );
    });

    it('carries the same code on a service envelope', () => {
        expect(rejectDatabaseEnvelope('auth', makeQueryTimeoutError()).errors).toEqual([
            expect.objectContaining({ code: 'QUERY_TIMEOUT' })
        ]);
    });

    it('logs its own line at error level and counts it, apart from an outage', async () => {
        const before = await timeoutCount();
        const error = makeQueryTimeoutError();

        rejectDatabaseError(makeResponseStub(), 'getProducts', error);

        expect(mockedLogger.error).toHaveBeenCalledWith('getProducts - Query timed out', {
            status: 503,
            error
        });
        expect(await timeoutCount()).toBe(before + 1);
    });

    it('does not count an outage as a query timeout', async () => {
        const before = await timeoutCount();

        rejectDatabaseError(makeResponseStub(), 'getProducts', makeConnectionError());

        expect(await timeoutCount()).toBe(before);
    });
});

describe('connection-error branch', () => {
    /**
     * An anonymous caller's login attempt must not be told "your credentials are wrong" (401)
     * when the real answer is "the database is unreachable" — RFC 9110 §15.5.2 vs §15.6.4.
     */
    it('answers 503, not the catch-all 500, for a Mongo outage', () => {
        expect(databaseErrorInterpreter(makeConnectionError())).toEqual([
            503,
            'Service unavailable'
        ]);
    });

    it('answers 503 for a Redis outage too', () => {
        expect(databaseErrorInterpreter(makeRedisError())).toEqual([503, 'Service unavailable']);
    });

    it('does not leak the driver message into the 503', () => {
        const [, message] = databaseErrorInterpreter(makeConnectionError());

        expect(message).not.toContain('27017');
    });

    it('answers a controller-caught outage the way the global handler does', () => {
        const response = makeResponseStub();
        const setHeader = jest.fn();
        Object.assign(response, { setHeader });

        rejectDatabaseError(response, 'getProducts', makeConnectionError());

        expect(response.status).toHaveBeenCalledWith(503);
        expect(setHeader).toHaveBeenCalledWith('Retry-After', expect.any(String));
        expect(response.json).toHaveBeenCalledWith(
            expect.objectContaining({
                errors: [expect.objectContaining({ code: 'SERVICE_UNAVAILABLE' })]
            })
        );
    });

    it('carries the same error code on a service envelope', () => {
        expect(rejectDatabaseEnvelope('auth', makeRedisError()).errors).toEqual([
            expect.objectContaining({ code: 'SERVICE_UNAVAILABLE' })
        ]);
    });
});

describe('rejectDatabaseEnvelope', () => {
    /**
     * The counterpart for services, which report failure by RETURNING an envelope and so have no
     * `Response` to send. Without it, six `.catch` handlers each re-derived the status inline and
     * spread the interpreter's tuple into the envelope, dropping the detail on the floor.
     */
    it('derives the status the interpreter chose', () => {
        expect(rejectDatabaseEnvelope('login', makeBsonError()).status).toBe(422);
    });

    it('collapses an unrecognised failure to 500', () => {
        expect(rejectDatabaseEnvelope('login', new Error('connection reset')).status).toBe(500);
    });

    it('logs the operation and the interpreter detail, with the status as metadata', () => {
        /**
         * The half a `Response`-less caller would otherwise lose: this is the only record that the
         * failure happened at all, and the only place the driver's own words are kept.
         */
        rejectDatabaseEnvelope('login', makeBsonError());

        // `warn`, not `error`: a 422 is the request's fault, not a server failure worth paging.
        expect(mockedLogger.warn).toHaveBeenCalledWith('login - Invalid identifier', {
            status: 422,
            error: expect.objectContaining({ name: 'BSONError' })
        });
        expect(mockedLogger.error).not.toHaveBeenCalled();
    });

    it('keeps the driver message out of the envelope entirely', () => {
        const envelope = rejectDatabaseEnvelope('cart', new Error('connection reset to shard-02'));

        expect(JSON.stringify(envelope)).not.toContain('shard-02');
        expect(envelope.message).toBe('Internal Server Error');
    });
});

/** An active span that records what it is told, in place of a provider. */
const spanSpy = () => {
    const span = {
        setAttribute: jest.fn(),
        setStatus: jest.fn(),
        recordException: jest.fn()
    };
    jest.spyOn(trace, 'getActiveSpan').mockReturnValue(asStub<Span>(span));
    return span;
};

describe('a 5xx marks the active span', () => {
    afterEach(() => {
        jest.restoreAllMocks();
    });

    it('sets the error status for a 500, so the trace counts as failed', () => {
        const span = spanSpy();

        rejectDatabaseError(makeResponseStub(), 'ctx', new Error('boom'));

        expect(span.setStatus).toHaveBeenCalledWith(
            expect.objectContaining({ code: SpanStatusCode.ERROR })
        );
    });

    it("leaves the span alone for a 4xx, which is the request's fault", () => {
        const span = spanSpy();

        rejectDatabaseEnvelope('ctx', makeBsonError());

        expect(span.setStatus).not.toHaveBeenCalled();
    });
});
