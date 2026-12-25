import { asStub } from '@tests/stub';
import type { Request, Response } from 'express';
import { requestLogger } from '@infrastructure/http/middlewares/request-logger';

jest.mock('@infrastructure/adapters/logger', () => ({
    __esModule: true,
    logger: {
        log: jest.fn(),
        info: jest.fn(),
        warn: jest.fn(),
        error: jest.fn()
    }
}));

jest.mock('@infrastructure/observability/metrics-http', () => ({
    __esModule: true,
    getRouteLabel: () => '/products'
}));

import { logger } from '@infrastructure/adapters/logger';

/** The logger, mocked so cases can assert the access line. */
const mockLog = logger.log as jest.MockedFunction<typeof logger.log>;

/** A request stub; a case overrides only the fields it tests. */
const buildRequest = (overrides: Partial<Request> = {}): Request =>
    asStub<Request>({
        method: 'GET',
        path: '/products',
        originalUrl: '/products',
        requestId: 'req-1',
        ...overrides
    });

/** A response stub that records what the code under test sets and sends. */
const buildResponse = (statusCode = 200): Response => {
    const listeners = new Map<string, (() => void)[]>();
    const once = (event: string, handler: () => void) => {
        const existing = listeners.get(event) ?? [];
        existing.push(handler);
        listeners.set(event, existing);
        return response;
    };
    const emit = (event: string) => {
        const handlers = listeners.get(event) ?? [];
        for (const handler of handlers) handler();
        listeners.delete(event);
        return true;
    };
    // The callbacks above close over `response`, and only run once it exists.
    const response = asStub<Response>({ statusCode, once, emit });
    return response;
};

describe('requestLogger', () => {
    beforeEach(() => jest.clearAllMocks());

    it('calls next() immediately', () => {
        const next = jest.fn();
        requestLogger(buildRequest(), buildResponse(), next);
        expect(next).toHaveBeenCalledTimes(1);
    });

    it('does not log before finish', () => {
        requestLogger(buildRequest(), buildResponse(), jest.fn());
        expect(mockLog).not.toHaveBeenCalled();
    });

    it.each([
        [200, 'info'],
        [404, 'warn'],
        [500, 'error']
    ])('logs at correct level for status %i (%s)', (status, level) => {
        const res = buildResponse(status);
        requestLogger(buildRequest(), res, jest.fn());
        res.emit('finish');
        const callArgs = mockLog.mock.calls[0] as unknown[];
        expect(callArgs[0]).toBe(level);
    });

    it('logs only the slim metadata fields', () => {
        const res = buildResponse(200);
        requestLogger(buildRequest(), res, jest.fn());
        res.emit('finish');

        const callArgs = mockLog.mock.calls[0] as unknown[];
        const meta = callArgs[2] as Record<string, unknown>;
        expect(meta).toEqual({
            requestId: 'req-1',
            method: 'GET',
            route: '/products',
            statusCode: 200,
            durationMs: expect.any(Number)
        });
        expect(meta.headers).toBeUndefined();
        expect(meta.user_id).toBeUndefined();
        expect(meta.userAgent).toBeUndefined();
    });

    it('names who made the request and from where', () => {
        const request = buildRequest({ ip: '203.0.113.9' });
        const res = buildResponse(200);
        requestLogger(request, res, jest.fn());
        // What happens between the two: the auth guard signs the caller in, and the client leaves.
        Object.assign(request, { authContext: { id: 'user-1' }, ip: undefined });
        res.emit('finish');

        const callArgs = mockLog.mock.calls[0] as unknown[];
        expect(callArgs[2]).toMatchObject({ actorUserId: 'user-1', ip: '203.0.113.9' });
    });

    it('does not log twice when finish fires more than once', () => {
        const res = buildResponse(200);
        requestLogger(buildRequest(), res, jest.fn());
        res.emit('finish');
        res.emit('finish');
        expect(mockLog).toHaveBeenCalledTimes(1);
    });
});
