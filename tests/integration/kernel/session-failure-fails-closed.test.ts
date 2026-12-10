// requires-module: observability
import cookieParser from 'cookie-parser';
import express, { type Request } from 'express';
import supertest from 'supertest';
import { handleUncaughtError } from '@app/error-handling';
import { registerAuthResolver } from '@kernel/authentication';
import {
    getAuth,
    isAuth,
    requirePermissionViaCookie,
    requireSessionViaCookie,
    stillHoldsRuleViaCookie,
    stillSignedInViaCookie
} from '@kernel/middlewares/authorizations';
import { logger } from '@infrastructure/adapters/logger';
import { asCustomer } from '../../support/callers';

/**
 * A failure resolving a session is a fault, not a guest — over real HTTP, through `getAuth`,
 * `isAuth` and the global error handler, with only the resolver faked.
 *
 * Only a MISS is a refused token, and it answers 401 `invalid_token` on every route except one
 * whose contract takes no sign-in. Every other rejection reaches the handler (500, or 503 for an
 * outage). The two live-stream cookie guards follow the same rule.
 */

/** What the faked resolver does with a bearer token. */
const fromBearer = jest.fn<Promise<unknown>, [string]>();

/** What the faked resolver does with a stream's session cookie. */
const watchCookie = jest.fn<Promise<unknown>, [string]>();

registerAuthResolver({
    fromBearer: (token) => fromBearer(token) as never,
    fromCookie: () => Promise.resolve({ miss: 'malformed' }),
    watchCookie: (token) => watchCookie(token) as never,
    cookieAuthenticates: () => false,
    clearDeadCookie: jest.fn()
});

/** A public route, a protected one and a security-open one behind the same `getAuth`, with the real error handler last. */
const app = express();

app.get('/public', getAuth, (_request, response) => {
    response.status(200).json({ ok: true });
});
app.get('/protected', getAuth, isAuth, (_request, response) => {
    response.status(200).json({ ok: true });
});
// A path the contract marks `security: []`, so `getAuth` looks the operation up and exempts it.
app.post('/account/login', getAuth, (_request, response) => {
    response.status(200).json({ ok: true });
});
// The two live-stream routes: signed in is enough, or one rule is asked.
app.use(cookieParser());

/** The request the session stream guard admitted, kept so the recheck can be run on it. */
let admitted: Request | undefined;

app.get('/stream/session', requireSessionViaCookie(), (request, response) => {
    admitted = request;
    response.status(200).json({ ok: true });
});
app.get(
    '/stream/permission',
    requirePermissionViaCookie('read', 'ObservabilitySnapshot'),
    (_request, response) => {
        response.status(200).json({ ok: true });
    }
);
app.use(handleUncaughtError);

describe('a session that cannot be resolved', () => {
    beforeEach(() => {
        fromBearer.mockReset();
    });

    it('answers 500 on a protected route when the resolver throws something unexpected', async () => {
        fromBearer.mockRejectedValue(new Error('something nobody anticipated'));

        const response = await supertest(app)
            .get('/protected')
            .set('Authorization', 'Bearer some.token');

        expect(response.status).toBe(500);
    });

    it('answers 500 on a public route too, instead of quietly browsing as a guest', async () => {
        fromBearer.mockRejectedValue(new Error('something nobody anticipated'));

        const response = await supertest(app)
            .get('/public')
            .set('Authorization', 'Bearer some.token');

        expect(response.status).toBe(500);
    });

    it('answers 503 when the resolver reports an outage', async () => {
        fromBearer.mockRejectedValue(
            Object.assign(new Error('server selection timed out'), {
                name: 'MongooseServerSelectionError'
            })
        );

        const response = await supertest(app)
            .get('/protected')
            .set('Authorization', 'Bearer some.token');

        expect(response.status).toBe(503);
    });

    it('still answers 401 for a refused token on a protected route', async () => {
        fromBearer.mockResolvedValue({ miss: 'expired' });

        const response = await supertest(app)
            .get('/protected')
            .set('Authorization', 'Bearer some.token');

        expect(response.status).toBe(401);
    });

    it('answers 401 invalid_token for a refused token on a public route', async () => {
        fromBearer.mockResolvedValue({ miss: 'malformed' });

        const response = await supertest(app)
            .get('/public')
            .set('Authorization', 'Bearer some.token');

        expect(response.status).toBe(401);
        expect(response.headers['www-authenticate']).toBe('Bearer error="invalid_token"');
    });

    it('still lets a refused token through on a security-open route', async () => {
        fromBearer.mockResolvedValue({ miss: 'malformed' });

        const response = await supertest(app)
            .post('/account/login')
            .set('Authorization', 'Bearer some.token');

        expect(response.status).toBe(200);
    });
});

describe('a stream cookie that cannot be resolved', () => {
    beforeEach(() => {
        watchCookie.mockReset();
    });

    it.each(['/stream/session', '/stream/permission'])(
        'answers 503 on %s when the resolver reports an outage',
        async (path) => {
            watchCookie.mockRejectedValue(
                Object.assign(new Error('server selection timed out'), {
                    name: 'MongooseServerSelectionError'
                })
            );

            const response = await supertest(app)
                .get(path)
                .set('Cookie', '__Host-session=stream.token');

            expect(response.status).toBe(503);
        }
    );

    it.each(['/stream/session', '/stream/permission'])(
        'answers 500 on %s when the resolver throws something unexpected',
        async (path) => {
            watchCookie.mockRejectedValue(new Error('something nobody anticipated'));

            const response = await supertest(app)
                .get(path)
                .set('Cookie', '__Host-session=stream.token');

            expect(response.status).toBe(500);
        }
    );

    it.each(['/stream/session', '/stream/permission'])(
        'still answers 401 on %s for a refused cookie',
        async (path) => {
            watchCookie.mockResolvedValue({ miss: 'expired' });

            const response = await supertest(app)
                .get(path)
                .set('Cookie', '__Host-session=stream.token');

            expect(response.status).toBe(401);
        }
    );

    it('answers 500 on /stream/permission when the judge itself breaks, not 401', async () => {
        // A resolved context with no roles makes the rule check throw something that is no refusal.
        watchCookie.mockResolvedValue({ ok: { context: {}, recheck: jest.fn() } });

        const response = await supertest(app)
            .get('/stream/permission')
            .set('Cookie', '__Host-session=stream.token');

        expect(response.status).toBe(500);
    });
});

/** Opens a stream through the real guard, then hands back the request it admitted. */
const openStream = async (): Promise<Request> => {
    watchCookie.mockResolvedValue({ ok: { context: asCustomer('user-1'), recheck: jest.fn() } });
    await supertest(app).get('/stream/session').set('Cookie', '__Host-session=stream.token');
    if (!admitted) throw new Error('the session stream was not admitted');
    return admitted;
};

describe('an open stream whose recheck cannot be answered', () => {
    it('ends the stream quietly when the session was refused', async () => {
        const request = await openStream();
        request.sessionRecheck = () => Promise.resolve({ miss: 'revoked' });
        const warn = jest.spyOn(logger, 'warn').mockImplementation(() => logger);

        await expect(stillSignedInViaCookie(request)).resolves.toBe(false);
        expect(warn).not.toHaveBeenCalled();
    });

    it.each([
        ['stillSignedInViaCookie', (request: Request) => stillSignedInViaCookie(request)],
        [
            'stillHoldsRuleViaCookie',
            (request: Request) => stillHoldsRuleViaCookie(request, 'read', 'Note')
        ]
    ])('ends the stream and warns when %s fails for another reason', async (_name, recheck) => {
        const request = await openStream();
        const outage = new Error('mongo is down');
        request.sessionRecheck = () => Promise.reject(outage);
        const warn = jest.spyOn(logger, 'warn').mockImplementation(() => logger);

        await expect(recheck(request)).resolves.toBe(false);
        expect(warn).toHaveBeenCalledWith('Session recheck failed', { error: outage });
    });
});
