/**
 * `handleUncaughtError` — driven directly, per its own docblock ("exported so it can be driven
 * directly"), rather than through a throwing route: the property under test is `resolveStatus`'s
 * own branching, which needs no HTTP layer at all.
 *
 * `tests/integration/auth-hardening.test.ts` already covers the express-level property that a
 * synchronous throw actually reaches this handler, and `tests/integration/bad-bodies.test.ts`
 * the genuine body-parser rejections (their own `.status`, real `expose`). This file is the
 * narrower one: what `clientErrorStatus` does with the two fields a thrown error may carry.
 */

import type { NextFunction, Request } from 'express';
import { asStub } from '@tests/stub';
import { makeResponseStub } from '@tests/express';
import { logger, serializeError } from '@infrastructure/adapters/logger';
import { handleUncaughtError, handleUnhandledRejection } from '@app/error-handling';
import { rejectDatabaseError } from '@infrastructure/http/errors';
import { trace, type Span } from '@opentelemetry/api';
import { processUnhandledRejectionsTotal } from '@infrastructure/observability/metrics-process';

/** Enough of a `Request` for the one field the handler reads: `requestId`, for the log line. */
const requestStub = () => asStub<Request>({ requestId: 'req-1', path: '/x', method: 'GET' });

/** The next() the handler is given; cases assert it was not called. */
const NEXT: NextFunction = jest.fn();

describe('handleUncaughtError', () => {
    it('reads a client status from statusCode when status is absent', () => {
        /**
         * http-errors sets both `.status` and `.statusCode`, but a thrower that follows only the
         * Node convention (`.statusCode`, no `.status`) still declares itself a client error --
         * `clientErrorStatus`'s own fallback, uncovered until now.
         */
        const error = Object.assign(new Error('bad range'), { expose: true, statusCode: 416 });

        const response = makeResponseStub();
        handleUncaughtError(error, requestStub(), response, NEXT);

        expect(response.status).toHaveBeenCalledWith(416);
    });

    it("answers a declared client status with that status's own code, not a handler-specific one", () => {
        const error = Object.assign(new Error('too big'), { expose: true, status: 413 });

        const response = makeResponseStub();
        handleUncaughtError(error, requestStub(), response, NEXT);

        expect(response.json.mock.calls[0]![0].errors[0].code).toBe('CONTENT_TOO_LARGE');
    });

    it('answers a client status the catalogue does not name with CLIENT_ERROR', () => {
        const error = Object.assign(new Error('bad range'), { expose: true, status: 416 });

        const response = makeResponseStub();
        handleUncaughtError(error, requestStub(), response, NEXT);

        expect(response.json.mock.calls[0]![0].errors[0].code).toBe('CLIENT_ERROR');
    });

    it('gives a CastError the same code whether a controller caught it or it escaped', () => {
        const cast = Object.assign(new Error('Cast to ObjectId failed'), { kind: 'ObjectId' });

        const caught = makeResponseStub();
        rejectDatabaseError(caught, 'test', cast);
        const escaped = makeResponseStub();
        handleUncaughtError(cast, requestStub(), escaped, NEXT);

        const codeOf = (response: typeof caught) => response.json.mock.calls[0]![0].errors[0].code;
        expect(codeOf(escaped)).toBe('UNPROCESSABLE_CONTENT');
        expect(codeOf(escaped)).toBe(codeOf(caught));
    });

    it('prefers status over statusCode when an error carries both', () => {
        const error = Object.assign(new Error('conflicting'), {
            expose: true,
            status: 409,
            statusCode: 416
        });

        const response = makeResponseStub();
        handleUncaughtError(error, requestStub(), response, NEXT);

        expect(response.status).toHaveBeenCalledWith(409);
    });

    it('falls through to the database interpreter when neither field is a valid 4xx', () => {
        /**
         * statusCode present but out of the 4xx range clientErrorStatus accepts -- resolveStatus
         * must not treat it as a declared client error.
         */
        const error = Object.assign(new Error('boom'), { expose: true, statusCode: 599 });

        const response = makeResponseStub();
        handleUncaughtError(error, requestStub(), response, NEXT);

        expect(response.status).toHaveBeenCalledWith(500);
    });

    it('answers the generic 500 for a thrown non-Error, instead of throwing itself', () => {
        const response = makeResponseStub();

        handleUncaughtError('boom', requestStub(), response, NEXT);

        expect(response.status).toHaveBeenCalledWith(500);
        expect(JSON.stringify(response.json.mock.calls[0]![0])).not.toContain('boom');
    });

    it('hands a mid-stream error to Express, which closes the connection', () => {
        const error = new Error('stream broke');
        const response = Object.assign(makeResponseStub(), { headersSent: true });
        const next = jest.fn();

        handleUncaughtError(error, requestStub(), response, next);

        expect(next).toHaveBeenCalledWith(error);
        expect(response.status).not.toHaveBeenCalled();
    });

    /**
     * A DB/Redis outage answers 503 (RFC 9110 §15.6.4), not the generic 500 every other
     * server-side failure gets — the whole point being that a client can tell "retry shortly"
     * apart from "something is broken".
     */
    describe('a Mongo/Redis outage (the databaseErrorInterpreter 503 branch)', () => {
        const outage = Object.assign(new Error('server selection timed out'), {
            name: 'MongoServerSelectionError'
        });

        /** `setHeader` is the one extra call this branch makes, beyond `status`/`json`. */
        const responseWithHeaders = () =>
            Object.assign(makeResponseStub(), { setHeader: jest.fn() });

        it('answers 503, not 500', () => {
            const response = responseWithHeaders();

            handleUncaughtError(outage, requestStub(), response, NEXT);

            expect(response.status).toHaveBeenCalledWith(503);
        });

        it('sets Retry-After as a hint for the client', () => {
            const response = responseWithHeaders();

            handleUncaughtError(outage, requestStub(), response, NEXT);

            expect(response.setHeader).toHaveBeenCalledWith('Retry-After', expect.any(String));
        });

        it('does not leak the driver message into the body', () => {
            const response = responseWithHeaders();

            handleUncaughtError(outage, requestStub(), response, NEXT);

            expect(JSON.stringify(response.json.mock.calls[0]![0])).not.toContain(
                'server selection'
            );
        });
    });
});

/** The one log call a handled error makes, whichever level it used. */
const loggedCall = (error: unknown) => {
    const warn = jest.spyOn(logger, 'warn').mockImplementation(() => logger);
    const failure = jest.spyOn(logger, 'error').mockImplementation(() => logger);

    handleUncaughtError(error, requestStub(), makeResponseStub(), NEXT);

    return [...warn.mock.calls, ...failure.mock.calls][0] as [string, { error: unknown }];
};

describe('handleUncaughtError log content', () => {
    afterEach(() => {
        jest.restoreAllMocks();
    });

    it('logs only the type of a body-parser error, never the body its message quotes', () => {
        const [headline, meta] = loggedCall(
            Object.assign(new SyntaxError('Unexpected token p in {"password":"hunter2"'), {
                expose: true,
                status: 400,
                type: 'entity.parse.failed'
            })
        );

        expect(meta.error).toEqual({ type: 'entity.parse.failed' });
        expect(JSON.stringify([headline, meta])).not.toContain('hunter2');
    });

    it('names a Mongo error by class in the headline and hands it to the logger, which scrubs it', () => {
        const [headline, meta] = loggedCall(
            Object.assign(new Error('E11000 duplicate key { email: "ada@example.com" }'), {
                name: 'MongoServerError',
                code: 11_000
            })
        );

        expect(headline).toBe('MongoServerError');
        expect(serializeError(meta.error)).toMatchObject({
            name: 'MongoServerError',
            code: 11_000
        });
        expect(JSON.stringify([headline, serializeError(meta.error)])).not.toContain(
            'ada@example.com'
        );
    });

    it('still logs any other error whole', () => {
        const failure = new Error('boom');

        const [headline, meta] = loggedCall(failure);

        expect(headline).toBe('Error: boom');
        expect(meta.error).toBe(failure);
    });
});

describe('handleUncaughtError log level', () => {
    afterEach(() => {
        jest.restoreAllMocks();
    });

    it('logs a client error at warn, not error', () => {
        const warn = jest.spyOn(logger, 'warn').mockImplementation(() => logger);
        const error = jest.spyOn(logger, 'error').mockImplementation(() => logger);

        handleUncaughtError(
            Object.assign(new Error('duplicate'), { expose: true, status: 409 }),
            requestStub(),
            makeResponseStub(),
            NEXT
        );

        expect(warn).toHaveBeenCalledTimes(1);
        expect(error).not.toHaveBeenCalled();
    });

    it('logs a server error at error', () => {
        const warn = jest.spyOn(logger, 'warn').mockImplementation(() => logger);
        const error = jest.spyOn(logger, 'error').mockImplementation(() => logger);

        handleUncaughtError(new Error('boom'), requestStub(), makeResponseStub(), NEXT);

        expect(error).toHaveBeenCalledTimes(1);
        expect(warn).not.toHaveBeenCalled();
    });
});

/** Run the handler with a stub span active; returns the stub. */
const spanAfter = (error: Error) => {
    const span = asStub<Span>({
        setAttribute: jest.fn(),
        setStatus: jest.fn(),
        recordException: jest.fn()
    });
    jest.spyOn(trace, 'getActiveSpan').mockReturnValue(span);
    jest.spyOn(logger, 'warn').mockImplementation(() => logger);
    jest.spyOn(logger, 'error').mockImplementation(() => logger);

    handleUncaughtError(error, requestStub(), makeResponseStub(), NEXT);

    return span;
};

describe('handleUncaughtError span status', () => {
    afterEach(() => {
        jest.restoreAllMocks();
    });

    it('leaves the span status unset for a 4xx (OTel HTTP semconv)', () => {
        const span = spanAfter(
            Object.assign(new Error('duplicate'), { expose: true, status: 409 })
        );

        expect(span.setStatus).not.toHaveBeenCalled();
    });

    it('marks the span failed for a 5xx', () => {
        const span = spanAfter(new Error('boom'));

        expect(span.setStatus).toHaveBeenCalledWith(expect.objectContaining({ code: 2 }));
    });
});

/** The counter's current value, read from the registry. */
const rejectionsCounted = () =>
    processUnhandledRejectionsTotal.get().then((metric) => metric.values[0]?.value ?? 0);

describe('handleUnhandledRejection', () => {
    afterEach(() => {
        jest.restoreAllMocks();
    });

    it('counts every rejection it sees', async () => {
        const before = await rejectionsCounted();

        handleUnhandledRejection(new Error('lost'));
        handleUnhandledRejection('also lost');

        expect(await rejectionsCounted()).toBe(before + 2);
    });

    it('returns, so the process keeps running', () => {
        expect(() => {
            handleUnhandledRejection(new Error('lost'));
        }).not.toThrow();
    });
});
