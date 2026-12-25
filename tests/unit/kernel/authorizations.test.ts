// requires-module: users, observability, locales, api-keys
/**
 * Authorization middlewares — `src/kernel/middlewares/authorizations.ts`.
 *
 * Three middlewares with deliberately different failure modes, and the difference is the point:
 *
 *   `getAuth`  — *optional* identification. No credential means "anonymous"; a bad bearer is
 *                refused 401 (RFC 6750 §3.1) unless the operation takes no sign-in; a resolver
 *                that REJECTS is a fault and goes to `next(error)`. It must always call `next()` exactly once, on
 *                every path, or the request hangs.
 *   `isAuth`   — *required* identification. Fails closed with 401.
 *   `requirePermission(ADMIN_ONLY_ACTION, ADMIN_ONLY_SUBJECT)`  — *required* elevation. Fails closed, and the status says which check refused:
 *                401 with no credentials at all (as `isAuth` does), 403 for a caller without the key.
 *                Both bodies stay generic; the reason is recorded in the audit trail only.
 *
 * The response layer is real (not mocked) so the asserted status codes are the ones a client
 * actually receives; only the audit sink and the JWT/DB boundaries are stubbed.
 */

import { asStub } from '@tests/stub';
import { freezeDate } from '@tests/clock';
import type { Request, Response, NextFunction } from 'express';
import {
    getTokenBearer,
    getAuth,
    isAuth,
    isAuthOrCredential,
    isAuthOrOwnerToken,
    requirePermission,
    requirePermissionViaCookie,
    requireSessionViaCookie,
    stillHoldsRuleViaCookie,
    stillSignedInViaCookie,
    requireFreshAuth,
    requireFreshAuthWhen
} from '@kernel/middlewares/authorizations';
import { registerAuthResolver, registerCredentialResolver } from '@kernel/authentication';
import { emitAuditEvent, coreAuditActions } from '@infrastructure/observability/audit';
import {
    securityEventsTotal,
    staleCredentialsTotal
} from '@infrastructure/observability/security-events';
import { makeResponseStub } from '@tests/express';
import { asCustomer, asAdmin, asManager } from '../../support/callers';
import { callerInScope } from '@kernel/permissions';
import type { AuthContext, Caller, CredentialKind } from '@types';

/**
 * What the credential limiter saw of the request at the moment `getAuth` handed it over: the
 * limiter keys on `credentialId`, so both fields must be set before the call.
 */
const mockLimiterSaw = jest.fn();

/** Every audit line written WITHOUT a stored row — what a log-only refusal reaches. */
const mockLoggedAuditLine = jest.fn();

/**
 * Only the sink is replaced; `buildAuditEvent` and the `coreAuditActions` vocabulary stay real, so an
 * event that stops matching the real builder's shape fails here rather than in production.
 */
jest.mock('@infrastructure/observability/audit', () => {
    const actual = jest.requireActual<typeof import('@infrastructure/observability/audit')>(
        '@infrastructure/observability/audit'
    );
    const emitAuditEvent = jest.fn();
    return {
        ...actual,
        emitAuditEvent,
        /**
         * `auditRefusal` (`kernel/middlewares/authorizations.ts`) calls `recordAudit`, which
         * closes over its own module's real `emitAuditEvent` — immune to the override above.
         * Reroute it through the replacement so this mocked `emitAuditEvent` still sees it.
         */
        recordAudit: (
            context: Parameters<typeof actual.recordAudit>[0],
            fields: Parameters<typeof actual.recordAudit>[1]
        ) => {
            if (!context) return;
            emitAuditEvent(actual.buildAuditEvent(context, fields));
        },
        /** The log-only twin: the same rerouting, into a spy that is NOT the stored-row emitter. */
        recordAuditLine: (
            context: Parameters<typeof actual.recordAuditLine>[0],
            fields: Parameters<typeof actual.recordAuditLine>[1]
        ) => {
            if (!context) return;
            mockLoggedAuditLine(actual.buildAuditEvent(context, fields));
        }
    };
});

/**
 * The limiter is another file's own subject (`rate-limit.test.ts`, the integration test of the
 * owner-token budgets); here `getAuth` only has to hand the request on.
 */
jest.mock('@infrastructure/http/middlewares/rate-limit', () => ({
    apiKeyLimiter: (request: Request, _response: Response, next: NextFunction) => {
        mockLimiterSaw({
            credentialId: request.credentialId,
            credentialKind: request.credentialKind
        });
        next();
    }
}));

/**
 * This tier declares no platform rule and no rule with a `stepUp` tier, and two of the cases below
 * need one. Two real rules are DECLARED differently at mount time only: `read:Translation` reads
 * as a platform rule and `update:Translation` demands a critical step-up. Who holds either is
 * still the real rules' answer.
 */
jest.mock('@kernel/permissions', () => {
    const actual = jest.requireActual<typeof import('@kernel/permissions')>('@kernel/permissions');
    return {
        ...actual,
        assertDeclared: (action: string, subject: string) => {
            const declared = actual.assertDeclared(action, subject);
            const id = actual.ruleId(action, subject);
            if (id === 'read:Translation') return { ...declared, scope: 'platform' as const };
            if (id === 'update:Translation') return { ...declared, stepUp: 'critical' as const };
            return declared;
        }
    };
});

/**
 * The guards do not look a user up themselves — they ask `kernel/authentication` for one, and
 * `account` supplies the implementation at boot. So the fake here is the RESOLVER, which is also
 * the whole contract these guards depend on:
 *
 *   - resolving `{ miss }` means the token is bad;
 *   - resolving `{ ok: undefined }` means the token was fine but names nobody;
 *   - a rejection is a fault (an outage or anything unanticipated): it goes to the error handler.
 *
 * `requirePermissionViaCookie(ADMIN_ONLY_ACTION, ADMIN_ONLY_SUBJECT)` turns the first into 401 and the second into 403, so the two must stay
 * distinguishable in the fake exactly as they are in production.
 */
/**
 * A key only `admin` holds — stands in for "the elevated permission" throughout this file, named
 * explicitly rather than through any scope-wide shortcut, since none exists.
 */
const [ADMIN_ONLY_ACTION, ADMIN_ONLY_SUBJECT] = ['delete', 'ApiKey'] as const;

/**
 * Runs the staff locales guard for one caller.
 * @param authContext - who is asking
 */
const runLocalesStaffGuard = (authContext: AuthContext) => {
    const next = jest.fn();
    const response = makeResponseStub();
    requirePermission('readAll', 'Locale')(makeRequest({ authContext }), response, next);
    return { next, response };
};

/** Stands in for verifying an access token. */
const fromAccessToken = jest.fn<Promise<unknown>, [string]>();

/** Stands in for verifying a refresh token. */
const fromRefreshToken = jest.fn<Promise<unknown>, [string]>();

/** What a stream's family recheck answers, standing in for the strategy's live-family check. */
const recheckFamily = jest.fn<Promise<unknown>, []>();

/** What the resolver is told to do with a cookie it refused, or one that names nobody. */
const clearDeadCookie = jest.fn();

/** Whether the session cookie authenticates ordinary routes — `cookie` mode's switch. */
let cookieAuthenticates = false;

registerAuthResolver({
    fromBearer: (token) => fromAccessToken(token) as never,
    fromCookie: (token) => fromRefreshToken(token) as never,
    watchCookie: (token) =>
        fromRefreshToken(token).then((resolution) =>
            'miss' in (resolution as object)
                ? (resolution as never)
                : asStub<never>({
                      ok: {
                          context: (resolution as { ok: AuthContext | undefined }).ok,
                          recheck: () => recheckFamily() as never
                      }
                  })
        ),
    cookieAuthenticates: () => cookieAuthenticates,
    clearDeadCookie
});

/** Fakes a credential module's resolver for `getAuth`'s `sk_...` branch. */
const fromBearerToken = jest.fn<Promise<unknown>, [string]>();

/** Fakes the personal-token resolver, for `getAuth`'s `pat_...` branch. */
const fromPersonalToken = jest.fn<Promise<unknown>, [string]>();

registerCredentialResolver('api_key', {
    fromBearerToken: (token) => fromBearerToken(token) as never
});
registerCredentialResolver('personal_token', {
    fromBearerToken: (token) => fromPersonalToken(token) as never
});

/** Stands in for verifying an access token. */
const mockedVerifyAccessToken = fromAccessToken;

/** Stands in for verifying a refresh token. */
const mockedVerifyRefreshToken = fromRefreshToken;

/** Alias kept for the cases: the bearer-credential resolver. */
const mockedResolveCredential = fromBearerToken;

/** The audit emitter, typed so cases can read its calls. */
const mockedEmitAuditEvent = emitAuditEvent as jest.MockedFunction<typeof emitAuditEvent>;

/** Request stub carrying an optional Authorization header and auth context. */
const makeRequest = (
    options: { authorization?: string; authContext?: AuthContext; kind?: CredentialKind } = {}
) =>
    asStub<Request>({
        header: jest.fn((name: string) =>
            name === 'Authorization' ? options.authorization : undefined
        ),
        authContext: options.authContext,
        // `getAuth` says how the session was carried; here, only a bearer header ever does.
        sessionVia: options.authContext && options.authorization ? 'bearer' : undefined,
        credentialKind:
            options.kind ?? (options.authContext && options.authorization ? 'session' : undefined),
        /**
         * Both, because `getAuth` sets both: a stub carrying only the session would let a guard
         * pass a test while attributing every denial in the trail to nobody.
         */
        caller: options.authContext && callerInScope(options.authContext, 'tenant'),
        baseUrl: '',
        path: '/protected',
        method: 'GET',
        headers: {}
    });

/** Request stub carrying a refresh cookie, for the cookie-authenticated middleware. */
const makeCookieRequest = (jwt?: string) =>
    asStub<Request>({
        cookies: jwt === undefined ? {} : { '__Host-session': jwt },
        header: jest.fn(),
        baseUrl: '',
        path: '/orders/1/invoice',
        method: 'GET',
        headers: {}
    });

/**
 * Request stub carrying a resolved `sk_...` API-key credential — `getAuth`'s credential branch's
 * own shape: `caller` and `credentialId` together, `authContext` never set.
 */
const makeCredentialRequest = () =>
    asStub<Request>({
        header: jest.fn(() => undefined),
        caller: asStub<Caller>({}),
        credentialId: 'cred-1',
        credentialKind: 'api_key',
        baseUrl: '',
        path: '/protected',
        method: 'GET',
        headers: {}
    });

/** `requireFreshAuth` sets `WWW-Authenticate` itself, so it reads and writes the stub's headers. */
const makeStepUpResponseStub = makeResponseStub;

/** `authTime` as `requireFreshAuth` reads it: epoch SECONDS, matching the JWT `auth_time` claim. */
const nowSeconds = () => Math.floor(Date.now() / 1000);

/** A request whose session authenticated well outside any tier's window. */
const staleRequest = () =>
    makeRequest({
        authContext: { ...asCustomer('user-1'), authTime: nowSeconds() - 999 },
        kind: 'session'
    });

/** Response stub with a chainable status().json(), capturing the real envelope. */

/** Runs an async middleware and resolves once it has called `next()`. */
const runUntilNext = async (
    middleware: (request: Request, response: Response, next: NextFunction) => void,
    request: Request,
    response: Response
) => {
    const next = jest.fn();
    const called = new Promise<void>((resolve) => {
        next.mockImplementation(() => resolve());
    });
    middleware(request, response, asStub<NextFunction>(next));
    await called;
    return next;
};

/**
 * Runs `getAuth` on an `sk_` token that does not resolve, until it answers: a refused key ends the
 * request with a 401 instead of calling `next`.
 */
const runUntilRefused = async (request: Request, next = jest.fn()) => {
    const response = makeResponseStub();
    const refused = new Promise<void>((resolve) => {
        response.json.mockImplementation(() => {
            resolve();
            return response;
        });
    });
    getAuth(request, response, asStub<NextFunction>(next));
    await refused;
    return { response, setHeader: response.setHeader };
};

describe('getTokenBearer', () => {
    it('strips the Bearer prefix and returns the token', () => {
        expect(getTokenBearer(makeRequest({ authorization: 'Bearer abc.def.ghi' }))).toBe(
            'abc.def.ghi'
        );
    });

    it('returns undefined when the header is absent', () => {
        expect(getTokenBearer(makeRequest())).toBeUndefined();
    });

    it('returns undefined when the header has a scheme but no token', () => {
        expect(getTokenBearer(makeRequest({ authorization: 'Bearer' }))).toBeUndefined();
    });

    it('accepts the scheme word in any case', () => {
        expect(getTokenBearer(makeRequest({ authorization: 'bEaReR abc' }))).toBe('abc');
    });

    it.each(['Basic abc', 'Foo abc', 'abc', 'Bearer a b'])(
        'refuses %j: another scheme, or no scheme word',
        (authorization) => {
            expect(getTokenBearer(makeRequest({ authorization }))).toBeUndefined();
        }
    );
});

describe('getAuth', () => {
    it('calls next without an auth context when no token is present', async () => {
        const request = makeRequest();

        const next = await runUntilNext(getAuth, request, makeResponseStub());

        expect(next).toHaveBeenCalledTimes(1);
        expect(request.authContext).toBeUndefined();
        /**
         * The JWT boundary must not even be reached — verifying an absent token would be work
         * done to produce a guaranteed failure.
         */
        expect(mockedVerifyAccessToken).not.toHaveBeenCalled();
    });

    it('attaches the identity of the user the token names', async () => {
        const resolved = { ...asAdmin('user-1'), username: 'tester', imageUrl: '/images/a.png' };
        mockedVerifyAccessToken.mockResolvedValue({ ok: resolved });

        const request = makeRequest({ authorization: 'Bearer valid.token' });
        await runUntilNext(getAuth, request, makeResponseStub());

        expect(request.authContext).toEqual(resolved);
        /**
         * The caller is resolved alongside the session, in the tenant: everything downstream reads
         * keys, and turning two role names into keys twice is how the two answers drift.
         */
        expect(request.caller).toEqual(callerInScope(resolved, 'tenant'));
    });

    it('carries the epoch the session was proved under onto the request, `0` included', async () => {
        const resolved = { ...asAdmin('user-1'), sessionEpoch: 0 };
        mockedVerifyAccessToken.mockResolvedValue({ ok: resolved });

        const request = makeRequest({ authorization: 'Bearer valid.token' });
        await runUntilNext(getAuth, request, makeResponseStub());

        expect(request.authContext?.sessionEpoch).toBe(0);
    });

    it.each(['malformed', 'invalid_signature', 'expired', 'revoked'] as const)(
        'answers 401 with WWW-Authenticate for a %s bearer, never anonymous',
        async (reason) => {
            /**
             * RFC 6750 §3.1: a bearer somebody chose to present and that is bad is told so, so
             * the client can refresh and retry instead of a public page quietly answering as a guest.
             */
            mockedVerifyAccessToken.mockResolvedValue({ miss: reason });
            const request = makeRequest({ authorization: 'Bearer stale.token' });
            const next = jest.fn();

            const { response, setHeader } = await runUntilRefused(request, next);

            expect(response.status).toHaveBeenCalledWith(401);
            expect(setHeader).toHaveBeenCalledWith(
                'WWW-Authenticate',
                'Bearer error="invalid_token"'
            );
            expect(next).not.toHaveBeenCalled();
            expect(request.authContext).toBeUndefined();
        }
    );

    it('answers 401 when the token is valid but the user no longer exists', async () => {
        // A deleted account holding a still-valid JWT has no identity to grant, and is told so.
        mockedVerifyAccessToken.mockResolvedValue({ ok: undefined });
        const request = makeRequest({ authorization: 'Bearer valid.token' });
        staleCredentialsTotal.reset();

        const { response } = await runUntilRefused(request);

        expect(response.status).toHaveBeenCalledWith(401);
        expect(request.authContext).toBeUndefined();
        const counted = await staleCredentialsTotal.get();
        expect(counted.values).toEqual([]);
        expect(mockLoggedAuditLine).toHaveBeenCalledTimes(1);
        expect(mockLoggedAuditLine).toHaveBeenCalledWith(
            expect.objectContaining({
                action: coreAuditActions.SECURITY_UNAUTHORIZED,
                actorUserId: 'anonymous',
                metadata: expect.objectContaining({ kind: 'session', reason: 'nobody' })
            })
        );
        expect(JSON.stringify(mockLoggedAuditLine.mock.calls)).not.toContain('valid.token');
        expect(mockedEmitAuditEvent).not.toHaveBeenCalled();
    });

    it('answers SESSION_IDLE, not a generic 401, for an idle staff session', async () => {
        mockedVerifyAccessToken.mockResolvedValue({ miss: 'idle' });

        const { response } = await runUntilRefused(
            makeRequest({ authorization: 'Bearer idle.token' })
        );

        expect(response.status).toHaveBeenCalledWith(401);
        expect(response.json).toHaveBeenCalledWith(
            expect.objectContaining({
                errors: [expect.objectContaining({ code: 'SESSION_IDLE' })]
            })
        );
    });

    it.each([
        ['the config read', 'GET', '/config'],
        ['login', 'POST', '/account/login'],
        ['refresh', 'POST', '/account/refresh'],
        ['signup', 'POST', '/account/signup']
    ])(
        'lets a stale bearer through on %s, whose contract takes no sign-in',
        async (_label, method, path) => {
            mockedVerifyAccessToken.mockResolvedValue({ miss: 'expired' });
            const request = makeRequest({ authorization: 'Bearer expired.token' });
            Object.assign(request, { method, path });

            const next = await runUntilNext(getAuth, request, makeResponseStub());

            expect(next).toHaveBeenCalledTimes(1);
            expect(request.authContext).toBeUndefined();
        }
    );

    it('forwards a failure nobody anticipated to the error handler, instead of going anonymous', async () => {
        /**
         * Only a miss proceeds anonymous. A resolver that REJECTS — an outage or anything else —
         * is a fault, not "your credentials are wrong": it is handed to the global handler (503 for
         * infrastructure, 500 otherwise, logged), never swallowed into a guest.
         */
        const failure = new Error('unexpected');
        mockedVerifyAccessToken.mockRejectedValue(failure);

        const request = makeRequest({ authorization: 'Bearer valid.token' });
        const next = await runUntilNext(getAuth, request, makeResponseStub());

        expect(next).toHaveBeenCalledTimes(1);
        expect(next).toHaveBeenCalledWith(failure);
        expect(request.authContext).toBeUndefined();
        expect(request.caller).toBeUndefined();
    });

    /**
     * A DB blip must not be told to the client as "your credentials are wrong" (RFC 9110
     * §15.5.2). `getAuth` forwards it to the global error handler instead, which answers 503.
     */
    it('forwards an infrastructure failure to the error handler, instead of going anonymous', async () => {
        const outage = Object.assign(new Error('server selection timed out'), {
            name: 'MongooseServerSelectionError'
        });
        mockedVerifyAccessToken.mockRejectedValue(outage);

        const request = makeRequest({ authorization: 'Bearer valid.token' });
        const next = await runUntilNext(getAuth, request, makeResponseStub());

        expect(next).toHaveBeenCalledTimes(1);
        expect(next).toHaveBeenCalledWith(outage);
        expect(request.authContext).toBeUndefined();
    });

    it('never sends a response of its own for a request that carries no credential', async () => {
        // It identifies; it does not authorize. Any status set here would pre-empt the route.
        const response = makeResponseStub();

        await runUntilNext(getAuth, makeRequest(), response);

        expect(response.status).not.toHaveBeenCalled();
        expect(response.json).not.toHaveBeenCalled();
    });

    /**
     * A forged or garbled bearer has no customer behind it: it is audited and counted. A stale
     * one (expired, or a revoked session) is a counter and a log line, never a row — the FE token
     * expires every few minutes.
     */
    it.each([
        ['invalid_signature', coreAuditActions.SECURITY_TOKEN_INVALID_SIGNATURE],
        ['malformed', coreAuditActions.SECURITY_TOKEN_MALFORMED]
    ] as const)('audits a %s bearer JWT as a security event', async (reason, action) => {
        mockedVerifyAccessToken.mockResolvedValue({ miss: reason });
        securityEventsTotal.reset();

        const request = makeRequest({ authorization: 'Bearer forged.token' });
        await runUntilRefused(request);

        expect(mockedEmitAuditEvent).toHaveBeenCalledWith(
            expect.objectContaining({
                action,
                outcome: 'failure',
                actorUserId: 'anonymous',
                metadata: expect.objectContaining({ kind: 'session', route: '/protected' })
            })
        );
        const counted = await securityEventsTotal.get();
        expect(counted.values).toEqual([
            expect.objectContaining({ labels: { event: action }, value: 1 })
        ]);
    });

    it.each(['expired', 'revoked'] as const)(
        'counts and logs a %s bearer JWT, without a stored row, and never writes the token',
        async (reason) => {
            mockedVerifyAccessToken.mockResolvedValue({ miss: reason });
            staleCredentialsTotal.reset();

            await runUntilRefused(makeRequest({ authorization: 'Bearer stale.token' }));

            expect(mockedEmitAuditEvent).not.toHaveBeenCalled();
            expect(mockLoggedAuditLine).toHaveBeenCalledTimes(1);
            expect(mockLoggedAuditLine).toHaveBeenCalledWith(
                expect.objectContaining({
                    action: coreAuditActions.SECURITY_UNAUTHORIZED,
                    metadata: expect.objectContaining({
                        kind: 'session',
                        reason,
                        route: '/protected',
                        method: 'GET'
                    })
                })
            );
            expect(JSON.stringify(mockLoggedAuditLine.mock.calls)).not.toContain('stale.token');
            const counted = await staleCredentialsTotal.get();
            expect(counted.values).toEqual([
                expect.objectContaining({ labels: { kind: 'session', reason }, value: 1 })
            ]);
        }
    );

    it.each([
        ['invalid_signature', coreAuditActions.SECURITY_TOKEN_INVALID_SIGNATURE],
        ['malformed', coreAuditActions.SECURITY_TOKEN_MALFORMED],
        ['revoked', coreAuditActions.SECURITY_API_KEY_REVOKED]
    ] as const)('audits a %s sk_ credential as a security event', async (reason, action) => {
        mockedResolveCredential.mockResolvedValue(
            reason === 'revoked' ? { miss: reason, credentialId: 'sk_abcdefgh' } : { miss: reason }
        );

        await runUntilRefused(makeRequest({ authorization: 'Bearer sk_abcdefgh_secret' }));

        expect(mockedEmitAuditEvent).toHaveBeenCalledWith(
            expect.objectContaining({
                action,
                metadata: expect.objectContaining({ kind: 'api_key' })
            })
        );
    });

    it('names the key on a revoked sk_ event, and no key on a forged one', async () => {
        mockedResolveCredential.mockResolvedValue({
            miss: 'revoked',
            credentialId: 'sk_abcdefgh'
        });
        await runUntilRefused(makeRequest({ authorization: 'Bearer sk_abcdefgh_secret' }));

        expect(mockedEmitAuditEvent).toHaveBeenLastCalledWith(
            expect.objectContaining({
                action: coreAuditActions.SECURITY_API_KEY_REVOKED,
                actorCredentialId: 'sk_abcdefgh'
            })
        );

        mockedEmitAuditEvent.mockClear();
        mockedResolveCredential.mockResolvedValue({ miss: 'invalid_signature' });
        await runUntilRefused(makeRequest({ authorization: 'Bearer sk_abcdefgh_secret' }));

        expect(mockedEmitAuditEvent).toHaveBeenLastCalledWith(
            expect.objectContaining({
                action: coreAuditActions.SECURITY_TOKEN_INVALID_SIGNATURE,
                actorCredentialId: undefined
            })
        );
    });

    it('logs a suspended sk_ credential as one named line: no stored row, no event, no secret', async () => {
        mockedResolveCredential.mockResolvedValue({
            miss: 'suspended',
            credentialId: 'sk_abcdefgh'
        });
        staleCredentialsTotal.reset();
        securityEventsTotal.reset();

        await runUntilRefused(makeRequest({ authorization: 'Bearer sk_abcdefgh_secret' }));

        expect(mockedEmitAuditEvent).not.toHaveBeenCalled();
        expect(mockLoggedAuditLine).toHaveBeenCalledTimes(1);
        expect(mockLoggedAuditLine).toHaveBeenCalledWith(
            expect.objectContaining({
                actorCredentialId: 'sk_abcdefgh',
                metadata: expect.objectContaining({ kind: 'api_key', reason: 'suspended' })
            })
        );
        expect(JSON.stringify(mockLoggedAuditLine.mock.calls)).not.toContain('abcdefgh_secret');
        const events = await securityEventsTotal.get();
        const stale = await staleCredentialsTotal.get();
        expect(events.values).toEqual([]);
        expect(stale.values).toEqual([
            expect.objectContaining({
                labels: { kind: 'api_key', reason: 'suspended' },
                value: 1
            })
        ]);
    });

    it('logs an expired sk_ credential as a line, without a stored row or the secret', async () => {
        mockedResolveCredential.mockResolvedValue({ miss: 'expired' });

        await runUntilRefused(makeRequest({ authorization: 'Bearer sk_abcdefgh_secret' }));

        expect(mockedEmitAuditEvent).not.toHaveBeenCalled();
        expect(mockLoggedAuditLine).toHaveBeenCalledWith(
            expect.objectContaining({
                metadata: expect.objectContaining({ kind: 'api_key', reason: 'expired' })
            })
        );
        expect(JSON.stringify(mockLoggedAuditLine.mock.calls)).not.toContain('abcdefgh_secret');
    });

    it.each(['malformed', 'invalid_signature', 'expired', 'revoked', 'suspended'] as const)(
        'answers 401 with WWW-Authenticate for a %s sk_ credential, never anonymous',
        async (reason) => {
            // The name rides only on the audit context: the request itself never carries it.
            mockedResolveCredential.mockResolvedValue(
                reason === 'revoked' || reason === 'suspended'
                    ? { miss: reason, credentialId: 'sk_abcdefgh' }
                    : { miss: reason }
            );
            const request = makeRequest({ authorization: 'Bearer sk_abcdefgh_secret' });

            const { response, setHeader } = await runUntilRefused(request);

            expect(response.status).toHaveBeenCalledWith(401);
            expect(setHeader).toHaveBeenCalledWith(
                'WWW-Authenticate',
                'Bearer error="invalid_token"'
            );
            expect(request.caller).toBeUndefined();
            expect(request.credentialId).toBeUndefined();
        }
    );

    it('resolves once when two mounted routers both apply it to the same request', async () => {
        /**
         * Two modules sharing a URL prefix (`account`, `addresses`) both mount this guard on
         * their own router; an unmatched request in the first falls through Express to the
         * second. The JWT boundary must be hit once, not twice.
         */
        const resolved = { ...asAdmin('user-1'), username: 'tester', imageUrl: '/images/a.png' };
        mockedVerifyAccessToken.mockResolvedValue({ ok: resolved });

        const request = makeRequest({ authorization: 'Bearer valid.token' });
        await runUntilNext(getAuth, request, makeResponseStub());
        await runUntilNext(getAuth, request, makeResponseStub());

        expect(mockedVerifyAccessToken).toHaveBeenCalledTimes(1);
        expect(request.authContext).toEqual(resolved);
    });

    it('resolves once for a credential caller across two mounted routers', async () => {
        const request = makeRequest();
        request.caller = asStub<never>({ kind: 'credential', credentialId: 'cred-1' });

        const next = await runUntilNext(getAuth, request, makeResponseStub());

        /**
         * Already resolved (by whichever router ran first) — the second pass must not touch the
         * JWT boundary at all, credential or not.
         */
        expect(next).toHaveBeenCalledTimes(1);
        expect(mockedVerifyAccessToken).not.toHaveBeenCalled();
    });

    /**
     * The credential twin of the JWT-path test above: `resolveCredential` failing because
     * the database is unreachable is not "unknown credential" (which resolves a `{ miss }`, never
     * rejects — see `resolveCredential`'s own docblock).
     */
    it('forwards an infrastructure failure on the credential path too, instead of going anonymous', async () => {
        const outage = Object.assign(new Error('server selection timed out'), {
            name: 'MongooseServerSelectionError'
        });
        mockedResolveCredential.mockRejectedValue(outage);

        const request = makeRequest({ authorization: 'Bearer sk_test_abc' });
        const next = await runUntilNext(getAuth, request, makeResponseStub());

        expect(next).toHaveBeenCalledTimes(1);
        expect(next).toHaveBeenCalledWith(outage);
        expect(request.caller).toBeUndefined();
    });

    it('forwards any other credential failure too, and the caller stays unset', async () => {
        const failure = new Error('unexpected');
        mockedResolveCredential.mockRejectedValue(failure);

        const request = makeRequest({ authorization: 'Bearer sk_test_abc' });
        const next = await runUntilNext(getAuth, request, makeResponseStub());

        expect(next).toHaveBeenCalledTimes(1);
        expect(next).toHaveBeenCalledWith(failure);
        expect(request.caller).toBeUndefined();
    });
});

/** A cookie-carrying request; `origin` is what an `Origin` header would say. */
const makeCookieModeRequest = (
    options: { method?: string; origin?: string; authorization?: string } = {}
) =>
    asStub<Request>({
        cookies: { '__Host-session': 'ses_the-cookie' },
        header: jest.fn((name: string) =>
            name === 'Authorization' ? options.authorization : undefined
        ),
        get: jest.fn((name: string) => (name === 'Origin' ? options.origin : undefined)),
        path: '/orders',
        method: options.method ?? 'GET',
        headers: {}
    });

/**
 * `cookie` session mode: the session cookie authenticates ordinary routes, so `getAuth` reads it
 * when no `Authorization` header is sent — and, since a cookie rides along on requests the user
 * never meant to make, refuses an UNSAFE one from a foreign origin before resolving anything.
 */
describe('getAuth in cookie mode', () => {
    beforeEach(() => {
        cookieAuthenticates = true;
        fromRefreshToken.mockReset();
    });

    afterEach(() => {
        cookieAuthenticates = false;
    });

    it('resolves the caller from the cookie, and says the session came by cookie', async () => {
        const resolved = asCustomer('user-1');
        fromRefreshToken.mockResolvedValue({ ok: resolved });

        const request = makeCookieModeRequest();
        await runUntilNext(getAuth, request, makeResponseStub());

        expect(fromRefreshToken).toHaveBeenCalledWith('ses_the-cookie');
        expect(request.authContext).toEqual(resolved);
        expect(request.sessionVia).toBe('cookie');
    });

    it('prefers a bearer header to the cookie, and says so', async () => {
        fromAccessToken.mockResolvedValue({ ok: asCustomer('user-1') });

        const request = makeCookieModeRequest({ authorization: 'Bearer ses_the-header' });
        await runUntilNext(getAuth, request, makeResponseStub());

        expect(fromAccessToken).toHaveBeenCalledWith('ses_the-header');
        expect(fromRefreshToken).not.toHaveBeenCalled();
        expect(request.sessionVia).toBe('bearer');
    });

    it.each(['POST', 'PUT', 'PATCH', 'DELETE'])(
        'refuses a %s naming a foreign origin with 403, resolving nothing',
        (method) => {
            const response = makeResponseStub();
            const next = jest.fn();

            getAuth(
                makeCookieModeRequest({ method, origin: 'https://evil.example' }),
                response,
                next
            );

            expect(response.status).toHaveBeenCalledWith(403);
            expect(next).not.toHaveBeenCalled();
            expect(fromRefreshToken).not.toHaveBeenCalled();
        }
    );

    it.each(['POST', 'DELETE'])('lets a %s from an allowed origin through', async (method) => {
        fromRefreshToken.mockResolvedValue({ ok: asCustomer('user-1') });

        const request = makeCookieModeRequest({ method, origin: 'http://localhost:8080' });
        await runUntilNext(getAuth, request, makeResponseStub());

        expect(request.sessionVia).toBe('cookie');
    });

    it.each(['GET', 'HEAD', 'OPTIONS'])(
        'does not ask a safe %s for an origin — it changes nothing',
        async (method) => {
            fromRefreshToken.mockResolvedValue({ ok: asCustomer('user-1') });

            const request = makeCookieModeRequest({ method, origin: 'https://evil.example' });
            await runUntilNext(getAuth, request, makeResponseStub());

            expect(request.sessionVia).toBe('cookie');
        }
    );

    it('lets an unsafe request with no Origin through, as a non-browser client sends it', async () => {
        fromRefreshToken.mockResolvedValue({ ok: asCustomer('user-1') });

        const request = makeCookieModeRequest({ method: 'POST' });
        await runUntilNext(getAuth, request, makeResponseStub());

        expect(request.sessionVia).toBe('cookie');
    });

    it('does not ask a bearer-authenticated unsafe request for an origin: no ambient credential', async () => {
        fromAccessToken.mockResolvedValue({ ok: asCustomer('user-1') });

        const request = makeCookieModeRequest({
            method: 'POST',
            origin: 'https://evil.example',
            authorization: 'Bearer ses_the-header'
        });
        await runUntilNext(getAuth, request, makeResponseStub());

        expect(request.sessionVia).toBe('bearer');
    });

    it('goes anonymous for a refused cookie, and clears it so it is never sent again', async () => {
        fromRefreshToken.mockResolvedValue({ miss: 'revoked' });
        clearDeadCookie.mockClear();

        const request = makeCookieModeRequest();
        const response = makeResponseStub();
        await runUntilNext(getAuth, request, response);

        expect(request.authContext).toBeUndefined();
        expect(request.sessionVia).toBeUndefined();
        expect(clearDeadCookie).toHaveBeenCalledWith(response);
        expect(clearDeadCookie).toHaveBeenCalledTimes(1);
    });

    it('leaves a cookie alone when it resolved to someone', async () => {
        clearDeadCookie.mockClear();

        fromRefreshToken.mockResolvedValue({ ok: asCustomer('user-1') });
        await runUntilNext(getAuth, makeCookieModeRequest(), makeResponseStub());

        expect(clearDeadCookie).not.toHaveBeenCalled();
    });

    it('clears a cookie that names nobody, and goes on as a guest', async () => {
        clearDeadCookie.mockClear();
        fromRefreshToken.mockResolvedValue({ ok: undefined });

        const request = makeCookieModeRequest();
        const response = makeResponseStub();
        const next = await runUntilNext(getAuth, request, response);

        expect(clearDeadCookie).toHaveBeenCalledTimes(1);
        expect(clearDeadCookie).toHaveBeenCalledWith(response);
        expect(request.authContext).toBeUndefined();
        expect(next).toHaveBeenCalledTimes(1);
    });

    it('does not clear a cookie when the resolver is down: nothing says it is dead', async () => {
        clearDeadCookie.mockClear();
        fromRefreshToken.mockRejectedValue(new Error('mongo is down'));

        await runUntilNext(getAuth, makeCookieModeRequest(), makeResponseStub());

        expect(clearDeadCookie).not.toHaveBeenCalled();
    });

    it('lets isAuth accept a cookie-authenticated session', async () => {
        fromRefreshToken.mockResolvedValue({ ok: asCustomer('user-1') });
        const request = makeCookieModeRequest();
        await runUntilNext(getAuth, request, makeResponseStub());
        const next = jest.fn();

        isAuth(request, makeResponseStub(), next);

        expect(next).toHaveBeenCalledTimes(1);
    });

    it('says the answer varies on Cookie, even for a request with none', async () => {
        const response = makeResponseStub();
        const noCookie = asStub<Request>({
            cookies: {},
            header: jest.fn(),
            get: jest.fn(),
            path: '/products',
            method: 'GET',
            headers: {}
        });
        await runUntilNext(getAuth, noCookie, response);

        expect(response.vary).toHaveBeenCalledWith('Cookie');
    });

    it('ignores the cookie in jwt mode, where it opens only an SSE stream', async () => {
        cookieAuthenticates = false;

        const request = makeCookieModeRequest();
        await runUntilNext(getAuth, request, makeResponseStub());

        expect(fromRefreshToken).not.toHaveBeenCalled();
        expect(request.authContext).toBeUndefined();
    });

    /**
     * One line per refused credential: `getAuth` logs the stale cookie, and the `isAuth` that then
     * answers the anonymous request must not log it a second time.
     */
    it.each(['idle', 'expired'] as const)(
        'logs a %s session cookie once across getAuth and isAuth',
        async (reason) => {
            fromRefreshToken.mockResolvedValue({ miss: reason });
            const request = makeCookieModeRequest();

            await runUntilNext(getAuth, request, makeResponseStub());
            isAuth(request, makeResponseStub(), jest.fn());

            expect(mockLoggedAuditLine).toHaveBeenCalledTimes(1);
            expect(mockLoggedAuditLine).toHaveBeenCalledWith(
                expect.objectContaining({ metadata: expect.objectContaining({ reason }) })
            );
            expect(mockedEmitAuditEvent).not.toHaveBeenCalled();
        }
    );

    it('logs a session cookie that names nobody once across two getAuth and isAuth', async () => {
        fromRefreshToken.mockResolvedValue({ ok: undefined });
        const request = makeCookieModeRequest();

        // Twice: two routers can share a prefix, and a guest is resolved again by the second.
        await runUntilNext(getAuth, request, makeResponseStub());
        await runUntilNext(getAuth, request, makeResponseStub());
        isAuth(request, makeResponseStub(), jest.fn());

        expect(fromRefreshToken).toHaveBeenCalledTimes(2);
        expect(mockLoggedAuditLine).toHaveBeenCalledTimes(1);
        expect(mockLoggedAuditLine).toHaveBeenCalledWith(
            expect.objectContaining({
                metadata: expect.objectContaining({ kind: 'session', reason: 'nobody' })
            })
        );
        expect(mockedEmitAuditEvent).not.toHaveBeenCalled();
    });

    it('stores a forged session cookie as one row, and logs no second line for its 401', async () => {
        fromRefreshToken.mockResolvedValue({ miss: 'invalid_signature' });
        const request = makeCookieModeRequest();

        await runUntilNext(getAuth, request, makeResponseStub());
        isAuth(request, makeResponseStub(), jest.fn());

        expect(mockedEmitAuditEvent).toHaveBeenCalledTimes(1);
        expect(mockLoggedAuditLine).not.toHaveBeenCalled();
    });

    it('does not name Cookie in jwt mode', async () => {
        cookieAuthenticates = false;

        const response = makeResponseStub();
        await runUntilNext(getAuth, makeCookieModeRequest(), response);

        expect(response.vary).not.toHaveBeenCalled();
    });
});

describe('isAuth', () => {
    it('passes through when both an auth context and a token are present', () => {
        const next = jest.fn();
        const response = makeResponseStub();

        isAuth(
            makeRequest({ authorization: 'Bearer valid.token', authContext: asCustomer('user-1') }),
            response,
            next
        );

        expect(next).toHaveBeenCalledTimes(1);
        expect(response.status).not.toHaveBeenCalled();
    });

    it('rejects with 401 when there is no auth context', () => {
        const next = jest.fn();
        const response = makeResponseStub();

        isAuth(makeRequest({ authorization: 'Bearer stale.token' }), response, next);

        expect(next).not.toHaveBeenCalled();
        expect(response.status).toHaveBeenCalledWith(401);
        expect(response.json).toHaveBeenCalledWith(
            expect.objectContaining({ title: 'Unauthorized', status: 401 })
        );
    });

    it('rejects with 401 when a context exists but the bearer token is gone', () => {
        /**
         * Both conditions are required. Accepting a context without its token would let an
         * already-populated request object stand in for a credential.
         */
        const next = jest.fn();
        const response = makeResponseStub();

        isAuth(makeRequest({ authContext: asCustomer('user-1') }), response, next);

        expect(next).not.toHaveBeenCalled();
        expect(response.status).toHaveBeenCalledWith(401);
    });

    it('logs an anonymous unauthorized line on rejection, and stores no row', () => {
        isAuth(makeRequest(), makeResponseStub(), jest.fn());

        expect(mockedEmitAuditEvent).not.toHaveBeenCalled();
        expect(mockLoggedAuditLine).toHaveBeenCalledTimes(1);
        expect(mockLoggedAuditLine).toHaveBeenCalledWith(
            expect.objectContaining({
                action: coreAuditActions.SECURITY_UNAUTHORIZED,
                actorUserId: 'anonymous',
                actorRole: 'anonymous',
                outcome: 'failure',
                metadata: expect.objectContaining({
                    reason: 'not_authenticated',
                    method: 'GET'
                })
            })
        );
    });

    it('records nothing when the request is allowed through', () => {
        isAuth(
            makeRequest({ authorization: 'Bearer valid.token', authContext: asCustomer('user-1') }),
            makeResponseStub(),
            jest.fn()
        );

        expect(mockedEmitAuditEvent).not.toHaveBeenCalled();
    });
});

describe('isAuthOrCredential', () => {
    it('passes through a bearer-authenticated human session', () => {
        const next = jest.fn();

        isAuthOrCredential(
            makeRequest({ authorization: 'Bearer valid.token', authContext: asCustomer('user-1') }),
            makeResponseStub(),
            next
        );

        expect(next).toHaveBeenCalledTimes(1);
    });

    it('passes through a resolved API-key credential', () => {
        const next = jest.fn();

        isAuthOrCredential(makeCredentialRequest(), makeResponseStub(), next);

        expect(next).toHaveBeenCalledTimes(1);
    });

    /**
     * The regression this guard exists to close: `requirePermissionViaCookie` sets `caller`
     * exactly as the credential branch does, so `caller`'s bare presence would admit a
     * cookie-only request here as if it were a credential. A route mounting this guard never
     * built to accept a refresh cookie must still refuse one.
     */
    it('rejects with 401 a caller resolved from the refresh cookie alone, no bearer token', () => {
        const next = jest.fn();
        const response = makeResponseStub();

        isAuthOrCredential(makeRequest({ authContext: asCustomer('user-1') }), response, next);

        expect(next).not.toHaveBeenCalled();
        expect(response.status).toHaveBeenCalledWith(401);
    });

    it('rejects with 401 when neither a session nor a credential was resolved', () => {
        const next = jest.fn();
        const response = makeResponseStub();

        isAuthOrCredential(makeRequest(), response, next);

        expect(next).not.toHaveBeenCalled();
        expect(response.status).toHaveBeenCalledWith(401);
    });
});

describe('requirePermission', () => {
    it('passes an unrestricted caller through', () => {
        const next = jest.fn();
        const response = makeResponseStub();

        requirePermission(ADMIN_ONLY_ACTION, ADMIN_ONLY_SUBJECT)(
            makeRequest({ authContext: asAdmin('user-1') }),
            response,
            next
        );

        expect(next).toHaveBeenCalledTimes(1);
        expect(response.status).not.toHaveBeenCalled();
    });

    it('rejects an authenticated caller without the wildcard with 403', () => {
        const next = jest.fn();
        const response = makeResponseStub();

        requirePermission(ADMIN_ONLY_ACTION, ADMIN_ONLY_SUBJECT)(
            makeRequest({ authContext: asCustomer('user-1') }),
            response,
            next
        );

        expect(next).not.toHaveBeenCalled();
        expect(response.status).toHaveBeenCalledWith(403);
    });

    it('refuses a caller holding only the narrow key of the same action and subject', () => {
        /**
         * `read:Locale` and `readAll:Locale` are both `read` on `Locale`, and every
         * signed-in account holds the first: the guard asks for the literal key, or a customer
         * reads the staff list.
         */
        const customer = runLocalesStaffGuard(asCustomer('user-1'));
        const staff = runLocalesStaffGuard(asAdmin('user-2'));

        expect(customer.next).not.toHaveBeenCalled();
        expect(customer.response.status).toHaveBeenCalledWith(403);
        expect(staff.next).toHaveBeenCalledTimes(1);
    });

    it('tells a staff member without an authenticator app to enrol, not just no', () => {
        const unarmed = { ...asAdmin('user-1'), authenticatorArmed: false };
        const next = jest.fn();
        const response = makeResponseStub();

        requirePermission(ADMIN_ONLY_ACTION, ADMIN_ONLY_SUBJECT)(
            makeRequest({ authContext: unarmed }),
            response,
            next
        );

        expect(next).not.toHaveBeenCalled();
        expect(response.status).toHaveBeenCalledWith(403);
        expect(response.json).toHaveBeenCalledWith(
            expect.objectContaining({
                errors: [expect.objectContaining({ code: 'SECOND_FACTOR_ENROLLMENT_REQUIRED' })]
            })
        );
        expect(mockedEmitAuditEvent).toHaveBeenCalledWith(
            expect.objectContaining({
                metadata: expect.objectContaining({ reason: 'second_factor_enrollment_required' })
            })
        );
    });

    it('does not say so to a customer, who could never hold the rule', () => {
        const response = makeResponseStub();

        requirePermission(ADMIN_ONLY_ACTION, ADMIN_ONLY_SUBJECT)(
            makeRequest({ authContext: asCustomer('user-1') }),
            response,
            jest.fn()
        );

        expect(response.json).toHaveBeenCalledWith(
            expect.objectContaining({
                errors: [expect.objectContaining({ code: 'FORBIDDEN' })]
            })
        );
    });

    it('answers 401, not 403, for an unauthenticated caller', () => {
        /**
         * 401 and 403 differ because the client's next move differs: 401 means "authenticate and
         * retry", 403 means "you are known and still refused". Both bodies stay generic; which
         * check refused is recorded in the audit trail (see the next test).
         */
        const next = jest.fn();
        const response = makeResponseStub();

        requirePermission(ADMIN_ONLY_ACTION, ADMIN_ONLY_SUBJECT)(makeRequest(), response, next);

        expect(next).not.toHaveBeenCalled();
        expect(response.status).toHaveBeenCalledWith(401);
    });

    it('distinguishes not-authenticated from not-permitted in the audit trail', () => {
        requirePermission(ADMIN_ONLY_ACTION, ADMIN_ONLY_SUBJECT)(
            makeRequest(),
            makeResponseStub(),
            jest.fn()
        );

        expect(mockedEmitAuditEvent).not.toHaveBeenCalled();
        expect(mockLoggedAuditLine).toHaveBeenCalledWith(
            expect.objectContaining({
                /**
                 * An absent session is an authentication failure, so it is logged as one — the
                 * same action `isAuth` emits, rather than a permission denial.
                 */
                action: coreAuditActions.SECURITY_UNAUTHORIZED,
                actorUserId: 'anonymous',
                actorRole: 'anonymous',
                metadata: expect.objectContaining({ reason: 'not_authenticated' })
            })
        );
    });

    it('attributes a not-permitted denial to the actual user, not to anonymous', () => {
        /**
         * The whole value of the audit record: "who tried". Falling back to 'anonymous' here
         * would erase the identity of a real user probing admin routes.
         */
        requirePermission(ADMIN_ONLY_ACTION, ADMIN_ONLY_SUBJECT)(
            makeRequest({ authContext: asCustomer('user-9') }),
            makeResponseStub(),
            jest.fn()
        );

        expect(mockedEmitAuditEvent).toHaveBeenCalledWith(
            expect.objectContaining({
                action: coreAuditActions.SECURITY_FORBIDDEN,
                actorUserId: 'user-9',
                metadata: expect.objectContaining({ reason: 'missing_permission' })
            })
        );
    });

    it('refuses an API-key credential a platform rule with 403, and audits why', () => {
        // An api-key is tenant-scoped by construction, so it can never satisfy a platform rule.
        const response = makeResponseStub();
        const next = jest.fn();

        requirePermission('read', 'ObservabilitySnapshot')(makeCredentialRequest(), response, next);

        expect(response.status).toHaveBeenCalledWith(403);
        expect(next).not.toHaveBeenCalled();
        expect(mockedEmitAuditEvent).toHaveBeenCalledWith(
            expect.objectContaining({
                action: coreAuditActions.SECURITY_FORBIDDEN,
                metadata: expect.objectContaining({
                    reason: 'credential_wrong_scope',
                    permission: expect.stringContaining('ObservabilitySnapshot')
                })
            })
        );
    });
});

/**
 * `requirePermissionViaCookie(ADMIN_ONLY_ACTION, ADMIN_ONLY_SUBJECT)` — admin elevation proved by the session COOKIE rather than a bearer header.
 *
 * It exists for the requests a browser makes without JavaScript setting a header: a file
 * opened in a new tab, an `EventSource` stream. Those cannot carry `Authorization`, so the
 * `HttpOnly` session cookie is the credential — checked against its stored `sessions` row (in `jwt`
 * mode the token's signature too), so a logged-out or revoked session is rejected rather than merely
 * an expired one.
 *
 * It is worth more than its size suggests: it gates a key, it is agnostic boilerplate every
 * derived project inherits, and its failure mode is silent. A mutant that turns the ability's
 * `can()` into `true` hands every logged-in user a document only a key-holder may read.
 */
describe('requirePermissionViaCookie', () => {
    /** An admin user document, as `findById` resolves one. */
    const adminUser = { ...asAdmin('admin-1'), username: 'root', imageUrl: '/images/root.png' };

    it('rejects with 401 when there is no session cookie at all', () => {
        const response = makeResponseStub();
        const next = jest.fn();

        requirePermissionViaCookie(ADMIN_ONLY_ACTION, ADMIN_ONLY_SUBJECT)(
            makeCookieRequest(),
            response,
            asStub<NextFunction>(next)
        );

        expect(response.status).toHaveBeenCalledWith(401);
        expect(next).not.toHaveBeenCalled();
        // The token is never even verified — no point paying for a signature check.
        expect(mockedVerifyRefreshToken).not.toHaveBeenCalled();
    });

    it('rejects an empty cookie value the same way as a missing one', () => {
        const response = makeResponseStub();

        requirePermissionViaCookie(ADMIN_ONLY_ACTION, ADMIN_ONLY_SUBJECT)(
            makeCookieRequest(''),
            response,
            asStub<NextFunction>(jest.fn())
        );

        expect(response.status).toHaveBeenCalledWith(401);
    });

    it('verifies the REFRESH token, not the access token', async () => {
        /**
         * The whole design decision: the cookie holds a refresh token, and verifying it against
         * the access-token secret would either always fail or, worse, accept the wrong audience.
         */
        mockedVerifyRefreshToken.mockResolvedValueOnce({ ok: adminUser });

        await runUntilNext(
            requirePermissionViaCookie(ADMIN_ONLY_ACTION, ADMIN_ONLY_SUBJECT),
            makeCookieRequest('cookie.jwt'),
            makeResponseStub()
        );

        expect(mockedVerifyRefreshToken).toHaveBeenCalledWith('cookie.jwt');
        expect(mockedVerifyAccessToken).not.toHaveBeenCalled();
    });

    it('admits an unrestricted caller and calls next exactly once', async () => {
        mockedVerifyRefreshToken.mockResolvedValueOnce({ ok: adminUser });

        const next = await runUntilNext(
            requirePermissionViaCookie(ADMIN_ONLY_ACTION, ADMIN_ONLY_SUBJECT),
            makeCookieRequest('cookie.jwt'),
            makeResponseStub()
        );

        expect(next).toHaveBeenCalledTimes(1);
    });

    it('populates authContext with the resolved caller', async () => {
        /**
         * Downstream handlers read the caller's keys; a context that arrives without them turns
         * an authorized request into a confusing 403 further down.
         */
        mockedVerifyRefreshToken.mockResolvedValueOnce({ ok: adminUser });
        const request = makeCookieRequest('cookie.jwt');

        await runUntilNext(
            requirePermissionViaCookie(ADMIN_ONLY_ACTION, ADMIN_ONLY_SUBJECT),
            request,
            makeResponseStub()
        );

        expect(request.authContext).toEqual(adminUser);
        expect(request.caller).toEqual(callerInScope(adminUser, 'tenant'));
    });

    it('rejects a valid session without the wildcard with 403', async () => {
        /**
         * The mutant that matters most: a key check forced to `true` would hand every logged-in
         * customer a document only the tenant's staff may see.
         */
        mockedVerifyRefreshToken.mockResolvedValueOnce({ ok: asCustomer('user-1') });
        const response = makeResponseStub();
        const next = jest.fn();

        requirePermissionViaCookie(ADMIN_ONLY_ACTION, ADMIN_ONLY_SUBJECT)(
            makeCookieRequest('cookie.jwt'),
            response,
            asStub<NextFunction>(next)
        );
        await new Promise((resolve) => setImmediate(resolve));

        expect(response.status).toHaveBeenCalledWith(403);
        expect(next).not.toHaveBeenCalled();
    });

    it('rejects with 401 when the token is valid but the user is gone', async () => {
        // The resolver answers `undefined` — a deleted account holding a still-signed cookie.
        mockedVerifyRefreshToken.mockResolvedValueOnce({ ok: undefined });
        const response = makeResponseStub();

        requirePermissionViaCookie(ADMIN_ONLY_ACTION, ADMIN_ONLY_SUBJECT)(
            makeCookieRequest('cookie.jwt'),
            response,
            asStub<NextFunction>(jest.fn())
        );
        await new Promise((resolve) => setImmediate(resolve));

        expect(response.status).toHaveBeenCalledWith(401);
    });

    it('records a forbidden attempt in the audit trail', async () => {
        mockedVerifyRefreshToken.mockResolvedValueOnce({ ok: asCustomer('user-1') });

        requirePermissionViaCookie(ADMIN_ONLY_ACTION, ADMIN_ONLY_SUBJECT)(
            makeCookieRequest('cookie.jwt'),
            makeResponseStub(),
            asStub<NextFunction>(jest.fn())
        );
        await new Promise((resolve) => setImmediate(resolve));

        expect(mockedEmitAuditEvent).toHaveBeenCalledWith(
            expect.objectContaining({
                action: coreAuditActions.SECURITY_FORBIDDEN,
                actorUserId: 'user-1',
                outcome: 'failure'
            })
        );
    });

    it('logs a cookie that resolves to nobody as an unauthorized attempt by the anonymous actor', async () => {
        // A line with an empty actor is a line nobody can act on.
        mockedVerifyRefreshToken.mockResolvedValueOnce({ ok: undefined });

        requirePermissionViaCookie(ADMIN_ONLY_ACTION, ADMIN_ONLY_SUBJECT)(
            makeCookieRequest('cookie.jwt'),
            makeResponseStub(),
            asStub<NextFunction>(jest.fn())
        );
        await new Promise((resolve) => setImmediate(resolve));

        expect(mockedEmitAuditEvent).not.toHaveBeenCalled();
        expect(mockLoggedAuditLine).toHaveBeenCalledWith(
            expect.objectContaining({
                action: coreAuditActions.SECURITY_UNAUTHORIZED,
                actorUserId: 'anonymous'
            })
        );
    });

    it('rejects a cookie whose signature does not verify, with 401 not 403', async () => {
        /**
         * 401 and 403 are different statements: "I do not know who you are" versus "I know, and
         * no". A forged cookie is the first.
         */
        mockedVerifyRefreshToken.mockResolvedValueOnce({ miss: 'invalid_signature' });
        const response = makeResponseStub();
        const next = jest.fn();

        requirePermissionViaCookie(ADMIN_ONLY_ACTION, ADMIN_ONLY_SUBJECT)(
            makeCookieRequest('forged.jwt'),
            response,
            asStub<NextFunction>(next)
        );
        await new Promise((resolve) => setImmediate(resolve));

        expect(response.status).toHaveBeenCalledWith(401);
        expect(next).not.toHaveBeenCalled();
        expect(mockedEmitAuditEvent).toHaveBeenCalledWith(
            expect.objectContaining({ action: coreAuditActions.SECURITY_TOKEN_INVALID_SIGNATURE })
        );
    });

    it.each(['idle', 'expired'] as const)(
        'logs a %s session cookie once on a cookie-guarded route',
        async (reason) => {
            mockedVerifyRefreshToken.mockResolvedValueOnce({ miss: reason });

            requirePermissionViaCookie(ADMIN_ONLY_ACTION, ADMIN_ONLY_SUBJECT)(
                makeCookieRequest('cookie.jwt'),
                makeResponseStub(),
                asStub<NextFunction>(jest.fn())
            );
            await new Promise((resolve) => setImmediate(resolve));

            expect(mockLoggedAuditLine).toHaveBeenCalledTimes(1);
            expect(mockLoggedAuditLine).toHaveBeenCalledWith(
                expect.objectContaining({ metadata: expect.objectContaining({ reason }) })
            );
        }
    );

    it('logs a request that arrives with no cookie at all, without a row', async () => {
        requirePermissionViaCookie(ADMIN_ONLY_ACTION, ADMIN_ONLY_SUBJECT)(
            makeCookieRequest(),
            makeResponseStub(),
            asStub<NextFunction>(jest.fn())
        );
        await new Promise((resolve) => setImmediate(resolve));

        expect(mockedEmitAuditEvent).not.toHaveBeenCalled();
        expect(mockLoggedAuditLine).toHaveBeenCalledWith(
            expect.objectContaining({ action: coreAuditActions.SECURITY_UNAUTHORIZED })
        );
    });

    it('hands a failed user lookup to the error handler: no answer, no audit row', async () => {
        /**
         * An outage is not "your credentials are wrong": the central handler answers 503 and the
         * security trail records nothing.
         */
        const outage = new Error('mongo is down');
        mockedVerifyRefreshToken.mockRejectedValueOnce(outage);
        const response = makeResponseStub();
        const next = jest.fn();

        requirePermissionViaCookie(ADMIN_ONLY_ACTION, ADMIN_ONLY_SUBJECT)(
            makeCookieRequest('cookie.jwt'),
            response,
            asStub<NextFunction>(next)
        );
        await new Promise((resolve) => setImmediate(resolve));

        expect(next).toHaveBeenCalledWith(outage);
        expect(response.status).not.toHaveBeenCalled();
        expect(mockedEmitAuditEvent).not.toHaveBeenCalled();
    });
});

/** A request the guard admitted: it carries the recheck the guard left on it. */
const admittedRequest = () => {
    const request = makeCookieRequest('cookie.jwt');
    request.sessionRecheck = () => recheckFamily() as never;
    return request;
};

/**
 * `stillHoldsRuleViaCookie` — the same verdict as `requirePermissionViaCookie`, re-run outside the
 * request lifecycle for the SSE stream's 30-second recheck. It never rejects: a resolver failure
 * must fail the stream closed exactly like a role that no longer holds the rule, since the stream
 * cannot tell the two apart and must not hang waiting to find out.
 */
describe('stillHoldsRuleViaCookie', () => {
    const adminUser = { ...asAdmin('admin-1'), username: 'root', imageUrl: '/images/root.png' };

    it('resolves true for a caller who still holds the rule', async () => {
        recheckFamily.mockResolvedValueOnce({ ok: adminUser });

        await expect(
            stillHoldsRuleViaCookie(admittedRequest(), ADMIN_ONLY_ACTION, ADMIN_ONLY_SUBJECT)
        ).resolves.toBe(true);
    });

    it('resolves false when the caller no longer holds the rule', async () => {
        recheckFamily.mockResolvedValueOnce({ ok: asCustomer('user-1') });

        await expect(
            stillHoldsRuleViaCookie(admittedRequest(), ADMIN_ONLY_ACTION, ADMIN_ONLY_SUBJECT)
        ).resolves.toBe(false);
    });

    it('resolves false when the session no longer names anyone', async () => {
        recheckFamily.mockResolvedValueOnce({ ok: undefined });

        await expect(
            stillHoldsRuleViaCookie(admittedRequest(), ADMIN_ONLY_ACTION, ADMIN_ONLY_SUBJECT)
        ).resolves.toBe(false);
    });

    it('resolves false once the session family is gone', async () => {
        recheckFamily.mockResolvedValueOnce({ miss: 'revoked' });

        await expect(
            stillHoldsRuleViaCookie(admittedRequest(), ADMIN_ONLY_ACTION, ADMIN_ONLY_SUBJECT)
        ).resolves.toBe(false);
    });

    it('fails closed, not rejected, when the recheck itself throws', async () => {
        // A datastore outage — the stream must close, not hang on an unhandled rejection.
        recheckFamily.mockRejectedValueOnce(new Error('mongo is down'));

        await expect(
            stillHoldsRuleViaCookie(admittedRequest(), ADMIN_ONLY_ACTION, ADMIN_ONLY_SUBJECT)
        ).resolves.toBe(false);
    });

    it('fails closed for a request the guard never admitted', async () => {
        await expect(
            stillHoldsRuleViaCookie(
                makeCookieRequest('cookie.jwt'),
                ADMIN_ONLY_ACTION,
                ADMIN_ONLY_SUBJECT
            )
        ).resolves.toBe(false);
        expect(recheckFamily).not.toHaveBeenCalled();
    });

    it('audits the refusal the same way the connect-time guard does', async () => {
        recheckFamily.mockResolvedValueOnce({ ok: asCustomer('user-1') });

        await stillHoldsRuleViaCookie(admittedRequest(), ADMIN_ONLY_ACTION, ADMIN_ONLY_SUBJECT);

        expect(mockedEmitAuditEvent).toHaveBeenCalledWith(
            expect.objectContaining({
                action: coreAuditActions.SECURITY_FORBIDDEN,
                actorUserId: 'user-1',
                outcome: 'failure'
            })
        );
    });

    it('does not audit a passing recheck', async () => {
        recheckFamily.mockResolvedValueOnce({ ok: adminUser });

        await stillHoldsRuleViaCookie(admittedRequest(), ADMIN_ONLY_ACTION, ADMIN_ONLY_SUBJECT);

        expect(mockedEmitAuditEvent).not.toHaveBeenCalled();
    });

    it('is bound to the family the guard saw, not to the cookie value presented later', async () => {
        mockedVerifyRefreshToken.mockResolvedValueOnce({ ok: adminUser });
        const request = makeCookieRequest('cookie.jwt');
        await new Promise<void>((resolve) => {
            requirePermissionViaCookie(ADMIN_ONLY_ACTION, ADMIN_ONLY_SUBJECT)(
                request,
                makeResponseStub(),
                () => {
                    resolve();
                }
            );
        });
        recheckFamily.mockResolvedValueOnce({ ok: adminUser });
        // The cookie rotates after connect; the old value would now be refused.
        request.cookies = { '__Host-session': 'rotated.jwt' };

        await expect(
            stillHoldsRuleViaCookie(request, ADMIN_ONLY_ACTION, ADMIN_ONLY_SUBJECT)
        ).resolves.toBe(true);
        expect(mockedVerifyRefreshToken).toHaveBeenCalledTimes(1);
    });
});

/**
 * `requireSessionViaCookie` / `stillSignedInViaCookie` — the cookie guard for a caller's own data
 * (the notification bell): a signed-in account is enough, no rule is asked, and the stream still
 * ends the moment the session is revoked.
 */
describe('requireSessionViaCookie', () => {
    it('answers 401 without a session cookie', () => {
        const response = makeResponseStub();
        const next = jest.fn();

        requireSessionViaCookie()(makeCookieRequest(), response, asStub<NextFunction>(next));

        expect(response.status).toHaveBeenCalledWith(401);
        expect(next).not.toHaveBeenCalled();
    });

    it('admits a customer holding none of the staff rules, and sets the caller the stream filters by', async () => {
        const customer = asCustomer('user-1');
        mockedVerifyRefreshToken.mockResolvedValueOnce({ ok: customer });
        const request = makeCookieRequest('cookie.jwt');

        const next = await runUntilNext(requireSessionViaCookie(), request, makeResponseStub());

        expect(next).toHaveBeenCalledTimes(1);
        expect(request.authContext).toEqual(customer);
        expect(request.caller).toEqual(callerInScope(customer, 'tenant'));
        expect(request.sessionRecheck).toBeDefined();
    });

    it('answers 401 when the cookie resolves to nobody', async () => {
        mockedVerifyRefreshToken.mockResolvedValueOnce({ ok: undefined });
        const response = makeResponseStub();
        const next = jest.fn();

        requireSessionViaCookie()(
            makeCookieRequest('cookie.jwt'),
            response,
            asStub<NextFunction>(next)
        );
        await new Promise((resolve) => setImmediate(resolve));

        expect(response.status).toHaveBeenCalledWith(401);
        expect(next).not.toHaveBeenCalled();
    });

    it('answers 401 when the session was revoked', async () => {
        mockedVerifyRefreshToken.mockResolvedValueOnce({ miss: 'revoked' });
        const response = makeResponseStub();

        requireSessionViaCookie()(
            makeCookieRequest('cookie.jwt'),
            response,
            asStub<NextFunction>(jest.fn())
        );
        await new Promise((resolve) => setImmediate(resolve));

        expect(response.status).toHaveBeenCalledWith(401);
    });
});

describe('stillSignedInViaCookie', () => {
    it('resolves true while the session names a user', async () => {
        recheckFamily.mockResolvedValueOnce({ ok: asCustomer('user-1') });

        await expect(stillSignedInViaCookie(admittedRequest())).resolves.toBe(true);
    });

    it('resolves false once the session family is revoked', async () => {
        recheckFamily.mockResolvedValueOnce({ miss: 'revoked' });

        await expect(stillSignedInViaCookie(admittedRequest())).resolves.toBe(false);
    });

    it('resolves false when the session no longer names anyone', async () => {
        recheckFamily.mockResolvedValueOnce({ ok: undefined });

        await expect(stillSignedInViaCookie(admittedRequest())).resolves.toBe(false);
    });

    it('fails closed when the recheck throws, and for a request the guard never admitted', async () => {
        recheckFamily.mockRejectedValueOnce(new Error('mongo is down'));

        await expect(stillSignedInViaCookie(admittedRequest())).resolves.toBe(false);
        await expect(stillSignedInViaCookie(makeCookieRequest('cookie.jwt'))).resolves.toBe(false);
    });
});

/**
 * `requireFreshAuth`/`requireFreshAuthWhen` — the step-up gate. MUST run after an identity guard
 * (`isAuth`, `isAuthOrOwnerToken` or `isAuthOrCredential`), so every case here starts from an
 * already-authenticated `authContext` carrying `authTime`.
 */
describe('requireFreshAuth', () => {
    /** Undoes `freezeDate` from the boundary test, pass or fail. */
    afterEach(() => {
        jest.useRealTimers();
    });

    it('passes a session authenticated well within the window', () => {
        const next = jest.fn();
        const response = makeStepUpResponseStub();

        requireFreshAuth('critical')(
            makeRequest({
                authContext: { ...asCustomer('user-1'), authTime: nowSeconds() },
                kind: 'session'
            }),
            response,
            next
        );

        expect(next).toHaveBeenCalledTimes(1);
        expect(response.status).not.toHaveBeenCalled();
    });

    it('rejects a session authenticated just outside the window, with 401', () => {
        const next = jest.fn();
        const response = makeStepUpResponseStub();

        requireFreshAuth('critical')(
            makeRequest({
                authContext: { ...asCustomer('user-1'), authTime: nowSeconds() - 301 },
                kind: 'session'
            }),
            response,
            next
        );

        expect(next).not.toHaveBeenCalled();
        expect(response.status).toHaveBeenCalledWith(401);
    });

    it('passes a session authenticated exactly at the boundary — inclusive, not exclusive', () => {
        freezeDate(new Date('2026-09-29T00:00:00Z'));
        const next = jest.fn();
        const response = makeStepUpResponseStub();

        requireFreshAuth('critical')(
            makeRequest({
                authContext: { ...asCustomer('user-1'), authTime: nowSeconds() - 300 },
                kind: 'session'
            }),
            response,
            next
        );

        expect(next).toHaveBeenCalledTimes(1);
    });

    it('carries REAUTH_REQUIRED and the tier in the error envelope', () => {
        const response = makeStepUpResponseStub();

        requireFreshAuth('critical')(
            makeRequest({
                authContext: { ...asCustomer('user-1'), authTime: nowSeconds() - 999 },
                kind: 'session'
            }),
            response,
            jest.fn()
        );

        expect(response.json).toHaveBeenCalledWith(
            expect.objectContaining({
                errors: [
                    expect.objectContaining({
                        code: 'REAUTH_REQUIRED',
                        details: { maxAge: 300 }
                    })
                ]
            })
        );
    });

    it('sets WWW-Authenticate for anything that speaks OAuth', () => {
        const response = makeStepUpResponseStub();

        requireFreshAuth('critical')(
            makeRequest({
                authContext: { ...asCustomer('user-1'), authTime: nowSeconds() - 999 },
                kind: 'session'
            }),
            response,
            jest.fn()
        );

        expect(response.setHeader).toHaveBeenCalledWith(
            'WWW-Authenticate',
            'Bearer error="insufficient_user_authentication", max_age=300'
        );
    });

    /**
     * The module docblock promises that every refusal by an identity guard leaves a trail, and a
     * stored row where it refuses a known caller: a direct mount too, not only
     * `requirePermission`'s own declared-stepUp path.
     */
    it('audits the refusal with SECURITY_REAUTH_REQUIRED, same as the declared-stepUp path', () => {
        requireFreshAuth('critical')(
            makeRequest({
                authContext: { ...asCustomer('user-1'), authTime: nowSeconds() - 999 },
                kind: 'session'
            }),
            makeStepUpResponseStub(),
            jest.fn()
        );

        expect(mockedEmitAuditEvent).toHaveBeenCalledWith(
            expect.objectContaining({
                action: coreAuditActions.SECURITY_REAUTH_REQUIRED,
                actorUserId: 'user-1',
                outcome: 'failure'
            })
        );
    });

    it('does not audit a session that passes the freshness check', () => {
        requireFreshAuth('critical')(
            makeRequest({
                authContext: { ...asCustomer('user-1'), authTime: nowSeconds() },
                kind: 'session'
            }),
            makeStepUpResponseStub(),
            jest.fn()
        );

        expect(mockedEmitAuditEvent).not.toHaveBeenCalled();
    });
});

describe('requireFreshAuthWhen', () => {
    it("skips the gate entirely when the predicate says this request doesn't need it", () => {
        /**
         * `POST /account/email-change` from an account with no second factor: the predicate says no
         * `otp` proof is needed, so this guard must not challenge a stale session.
         */
        const next = jest.fn();
        const response = makeResponseStub();

        requireFreshAuthWhen(() => false, 'sensitive')(staleRequest(), response, next);

        expect(next).toHaveBeenCalledTimes(1);
        expect(response.status).not.toHaveBeenCalled();
    });

    it('applies requireFreshAuth when the predicate says this request needs it', () => {
        const next = jest.fn();
        const response = makeStepUpResponseStub();

        requireFreshAuthWhen(() => true, 'sensitive')(staleRequest(), response, next);

        expect(next).not.toHaveBeenCalled();
        expect(response.status).toHaveBeenCalledWith(401);
    });

    it('passes a fresh session through even when the predicate says it needs checking', () => {
        const next = jest.fn();
        const response = makeResponseStub();

        requireFreshAuthWhen(() => true, 'sensitive')(
            makeRequest({
                authContext: { ...asCustomer('user-1'), authTime: nowSeconds() },
                kind: 'session'
            }),
            response,
            next
        );

        expect(next).toHaveBeenCalledTimes(1);
    });
});

/**
 * What a personal token's resolver answers: a manager's context and the rules the token was made
 * with. The public id is the one an audit line names.
 */
const resolvedToken = (rules: readonly string[], owner: AuthContext = asManager('owner-1')) => ({
    ok: {
        kind: 'personal_token' as const,
        owner,
        permissions: rules,
        credentialId: 'pat_abcdefgh'
    }
});

/**
 * Runs `getAuth` on a `pat_` token that resolves to `rules` of `owner`, and returns the request it
 * populated: the same request every guard below is then asked about.
 */
const tokenRequestOf = async (rules: readonly string[], owner?: AuthContext) => {
    fromPersonalToken.mockResolvedValue(resolvedToken(rules, owner));
    const request = makeRequest({ authorization: 'Bearer pat_abcdefgh_secret' });
    await runUntilNext(getAuth, request, makeResponseStub());
    return request;
};

/** Runs one identity guard and answers whether it let the request through. */
const admitted = (
    guard: (request: Request, response: Response, next: NextFunction) => void,
    request: Request
): boolean => {
    const next = jest.fn();
    const response = makeResponseStub();
    guard(request, response, asStub<NextFunction>(next));
    if (next.mock.calls.length === 0) expect(response.status).toHaveBeenCalledWith(401);
    return next.mock.calls.length === 1;
};

describe('getAuth with a personal token', () => {
    beforeEach(() => {
        mockLimiterSaw.mockClear();
        fromPersonalToken.mockReset();
        fromBearerToken.mockReset();
    });

    it('acts as its owner: the owner is the caller, never a fresh login, rules carried', async () => {
        const request = await tokenRequestOf(['read:Note']);

        expect(fromPersonalToken).toHaveBeenCalledWith('pat_abcdefgh_secret');
        expect(fromBearerToken).not.toHaveBeenCalled();
        expect(request.caller?.id).toBe('owner-1');
        expect(request.authContext).toMatchObject({
            id: 'owner-1',
            authTime: 0,
            amr: [],
            tokenRules: ['read:Note']
        });
        expect(request.credentialId).toBe('pat_abcdefgh');
        expect(request.credentialKind).toBe('personal_token');
        expect(request.sessionVia).toBeUndefined();
        expect(mockLimiterSaw).toHaveBeenCalledTimes(1);
        expect(mockLimiterSaw).toHaveBeenCalledWith({
            credentialId: 'pat_abcdefgh',
            credentialKind: 'personal_token'
        });
    });

    it('carries no session epoch, even when its owner context has one: a token is no session', async () => {
        const request = await tokenRequestOf(['read:Note'], {
            ...asManager('owner-1'),
            sessionEpoch: 1_700_000_000_123
        });

        expect(request.authContext).toBeDefined();
        expect(request.authContext?.sessionEpoch).toBeUndefined();
    });

    it('is capped on the request itself: only the rules the token holds, of the ones its owner holds', async () => {
        const request = await tokenRequestOf(['read:Note', 'readAll:Note']);

        // A manager holds `read:Note` but not `readAll:Note`; the token holds both. Note rules only:
        // a tier's guest rules (core's `read:Locale`) are held beside them.
        expect(
            [...(request.caller?.permissions ?? [])].filter((rule) => rule.endsWith(':Note'))
        ).toEqual(['read:Note']);
    });

    it('sends an sk_ credential to the key resolver, and says api_key', async () => {
        fromBearerToken.mockResolvedValue({
            ok: {
                kind: 'api_key',
                caller: asStub<Caller>({ id: 'key-1' }),
                credentialId: 'sk_abcdefgh'
            }
        });
        const request = makeRequest({ authorization: 'Bearer sk_abcdefgh_secret' });

        await runUntilNext(getAuth, request, makeResponseStub());

        expect(fromPersonalToken).not.toHaveBeenCalled();
        expect(request.credentialKind).toBe('api_key');
        expect(request.authContext).toBeUndefined();
        expect(mockLimiterSaw).toHaveBeenCalledTimes(1);
        expect(mockLimiterSaw).toHaveBeenCalledWith({
            credentialId: 'sk_abcdefgh',
            credentialKind: 'api_key'
        });
    });

    it('says session for a bearer session and for a cookie session', async () => {
        fromAccessToken.mockResolvedValue({ ok: asCustomer('user-1') });
        const bearer = makeRequest({ authorization: 'Bearer valid.token' });
        await runUntilNext(getAuth, bearer, makeResponseStub());

        cookieAuthenticates = true;
        fromRefreshToken.mockResolvedValue({ ok: asCustomer('user-1') });
        const cookie = asStub<Request>({
            cookies: { '__Host-session': 'ses_the-cookie' },
            header: jest.fn(),
            get: jest.fn(),
            path: '/orders',
            method: 'GET',
            headers: {}
        });
        await runUntilNext(getAuth, cookie, makeResponseStub());
        cookieAuthenticates = false;

        expect(bearer.credentialKind).toBe('session');
        expect(cookie.credentialKind).toBe('session');
    });

    it.each(['revoked', 'expired', 'suspended'] as const)(
        'counts and logs a %s token with its public id, without a stored row or the secret',
        async (reason) => {
            fromPersonalToken.mockResolvedValue({ miss: reason, credentialId: 'pat_abcdefgh' });
            staleCredentialsTotal.reset();
            securityEventsTotal.reset();
            mockedEmitAuditEvent.mockClear();
            mockLoggedAuditLine.mockClear();

            const { response } = await runUntilRefused(
                makeRequest({ authorization: 'Bearer pat_abcdefgh_secret' })
            );

            expect(response.status).toHaveBeenCalledWith(401);
            expect(mockedEmitAuditEvent).not.toHaveBeenCalled();
            expect(mockLoggedAuditLine).toHaveBeenCalledTimes(1);
            expect(mockLoggedAuditLine).toHaveBeenCalledWith(
                expect.objectContaining({
                    actorCredentialId: 'pat_abcdefgh',
                    metadata: expect.objectContaining({ kind: 'personal_token', reason })
                })
            );
            expect(JSON.stringify(mockLoggedAuditLine.mock.calls)).not.toContain('abcdefgh_secret');
            const events = await securityEventsTotal.get();
            const stale = await staleCredentialsTotal.get();
            expect(events.values).toEqual([]);
            expect(stale.values).toEqual([
                expect.objectContaining({
                    labels: { kind: 'personal_token', reason },
                    value: 1
                })
            ]);
        }
    );

    it('answers 401 with WWW-Authenticate for a token that does not resolve, never anonymous', async () => {
        fromPersonalToken.mockResolvedValue({ miss: 'malformed' });

        const { response, setHeader } = await runUntilRefused(
            makeRequest({ authorization: 'Bearer pat_abcdefgh_secret' })
        );

        expect(response.status).toHaveBeenCalledWith(401);
        expect(setHeader).toHaveBeenCalledWith('WWW-Authenticate', 'Bearer error="invalid_token"');
    });
});

describe('the three identity guards, by credential kind', () => {
    beforeEach(() => {
        fromPersonalToken.mockReset();
    });

    it('isAuth admits a session only: the token answers 401 on the request that just passed the owner-token guard', async () => {
        const token = await tokenRequestOf(['read:Note']);

        expect(admitted(isAuthOrOwnerToken, token)).toBe(true);
        expect(admitted(isAuth, token)).toBe(false);
    });

    it('isAuthOrOwnerToken admits a session and a token, and gives a key the 401 isAuth gives it', async () => {
        const token = await tokenRequestOf(['read:Note']);
        const session = makeRequest({
            authorization: 'Bearer valid.token',
            authContext: asCustomer('user-1')
        });
        const key = makeCredentialRequest();

        expect(admitted(isAuthOrCredential, key)).toBe(true);
        expect(admitted(isAuthOrOwnerToken, session)).toBe(true);
        expect(admitted(isAuthOrOwnerToken, token)).toBe(true);
        expect(admitted(isAuthOrOwnerToken, key)).toBe(false);
        expect(admitted(isAuth, key)).toBe(false);
    });

    it('isAuthOrCredential admits all three kinds', async () => {
        const token = await tokenRequestOf(['read:Note']);
        const session = makeRequest({
            authorization: 'Bearer valid.token',
            authContext: asCustomer('user-1')
        });

        expect(admitted(isAuthOrCredential, session)).toBe(true);
        expect(admitted(isAuthOrCredential, makeCredentialRequest())).toBe(true);
        expect(admitted(isAuthOrCredential, token)).toBe(true);
    });

    it.each([
        ['isAuth', isAuth],
        ['isAuthOrOwnerToken', isAuthOrOwnerToken],
        ['isAuthOrCredential', isAuthOrCredential]
    ])(
        '%s refuses a request with a caller and no kind, and admits it once getAuth says session',
        (_name, guard) => {
            // What the cookie guard of an SSE stream leaves: an `authContext`, a `caller`, no kind.
            const request = makeRequest({ authContext: asCustomer('user-1') });

            expect(admitted(guard, request)).toBe(false);

            request.credentialKind = 'session';
            expect(admitted(guard, request)).toBe(true);
        }
    );
});

describe('what a token and a request with no kind may not do', () => {
    beforeEach(() => {
        fromPersonalToken.mockReset();
        mockedEmitAuditEvent.mockClear();
    });

    it('a platform rule answers 403 to a token whose owner holds that rule, after a tenant rule let the same token through', async () => {
        const token = await tokenRequestOf(['read:Note', 'read:Translation'], asManager('owner-1'));
        const tenantNext = jest.fn();
        requirePermission('read', 'Note')(token, makeResponseStub(), tenantNext);
        expect(tenantNext).toHaveBeenCalledTimes(1);

        const response = makeResponseStub();
        const next = jest.fn();
        requirePermission('read', 'Translation')(token, response, next);

        expect(next).not.toHaveBeenCalled();
        expect(response.status).toHaveBeenCalledWith(403);
        expect(mockedEmitAuditEvent).toHaveBeenCalledWith(
            expect.objectContaining({
                metadata: expect.objectContaining({ reason: 'credential_wrong_scope' })
            })
        );
    });

    it('a platform rule is held through a session, so the kind is what refused the token', () => {
        const next = jest.fn();

        requirePermission('read', 'Translation')(
            makeRequest({
                authorization: 'Bearer valid.token',
                authContext: asManager('owner-1')
            }),
            makeResponseStub(),
            next
        );

        expect(next).toHaveBeenCalledTimes(1);
    });

    it('a platform rule refuses a request with a caller and no kind', () => {
        const request = makeRequest({ authContext: asManager('owner-1') });
        const response = makeResponseStub();
        const next = jest.fn();

        requirePermission('read', 'Translation')(request, response, next);

        expect(next).not.toHaveBeenCalled();
        expect(response.status).toHaveBeenCalledWith(403);

        request.credentialKind = 'session';
        const again = jest.fn();
        requirePermission('read', 'Translation')(request, makeResponseStub(), again);
        expect(again).toHaveBeenCalledTimes(1);
    });
});

describe('a rule with a stepUp tier, by credential kind', () => {
    beforeEach(() => {
        fromPersonalToken.mockReset();
        mockedEmitAuditEvent.mockClear();
    });

    it('a fresh session passes it and a stale one is challenged with 401', () => {
        const fresh = makeRequest({
            authorization: 'Bearer valid.token',
            authContext: { ...asManager('owner-1'), authTime: nowSeconds() }
        });
        const stale = makeRequest({
            authorization: 'Bearer valid.token',
            authContext: { ...asManager('owner-1'), authTime: nowSeconds() - 999 }
        });
        const next = jest.fn();
        const response = makeResponseStub();

        requirePermission('update', 'Translation')(fresh, makeResponseStub(), next);
        requirePermission('update', 'Translation')(stale, response, jest.fn());

        expect(next).toHaveBeenCalledTimes(1);
        expect(response.status).toHaveBeenCalledWith(401);
    });

    it('a token that holds the rule answers 403 credential_cannot_step_up, never a challenge', async () => {
        const token = await tokenRequestOf(['read:Note', 'update:Translation']);
        const open = jest.fn();
        requirePermission('read', 'Note')(token, makeResponseStub(), open);
        expect(open).toHaveBeenCalledTimes(1);

        // The token does not name `update:Note`: that refusal is not the step-up one.
        const notNamed = jest.fn();
        requirePermission('update', 'Note')(token, makeResponseStub(), notNamed);
        expect(notNamed).not.toHaveBeenCalled();

        const response = makeResponseStub();
        const next = jest.fn();
        requirePermission('update', 'Translation')(token, response, next);

        expect(next).not.toHaveBeenCalled();
        expect(response.status).toHaveBeenCalledWith(403);
        expect(response.setHeader).not.toHaveBeenCalledWith(
            'WWW-Authenticate',
            expect.stringContaining('insufficient_user_authentication')
        );
        expect(mockedEmitAuditEvent).toHaveBeenCalledWith(
            expect.objectContaining({
                metadata: expect.objectContaining({ reason: 'credential_cannot_step_up' })
            })
        );
    });

    it('a request with a caller and no kind is refused 403, and passes once the kind says session', () => {
        const request = makeRequest({
            authContext: { ...asManager('owner-1'), authTime: nowSeconds() }
        });
        const response = makeResponseStub();
        const next = jest.fn();

        requirePermission('update', 'Translation')(request, response, next);
        expect(next).not.toHaveBeenCalled();
        expect(response.status).toHaveBeenCalledWith(403);

        request.credentialKind = 'session';
        const again = jest.fn();
        requirePermission('update', 'Translation')(request, makeResponseStub(), again);
        expect(again).toHaveBeenCalledTimes(1);
    });
});
