// requires-module: users
/**
 * @module
 * Step-up, demanded by the KEY rather than by the route — `requirePermission` reading `stepUp`
 * off `shared/authorization-keys.generated.yaml`.
 *
 * Two properties are worth asserting and neither is obvious from the code:
 *
 *   1. **Refused before challenged.** A caller who could never take the action is told no, not
 *      told to re-authenticate — the second answer hands them a fact about the permission model
 *      they had not earned.
 *   2. **The demand is audited.** "We asked" is the half of step-up nobody can reconstruct
 *      afterwards: the retry that follows looks like an ordinary success, and a challenge nobody
 *      logged is a control nobody can show was applied.
 */

import type { NextFunction, Request } from 'express';
import { makeResponseStub } from '@tests/express';
import { asStub } from '@tests/stub';
import { asCustomer, asAdmin } from '../../support/callers';
import { callerInScope } from '@kernel/permissions';
import type { AuthContext } from '@types';
import {
    requireFreshAuth,
    requireFreshAuthWhen,
    requirePermission
} from '@kernel/middlewares/authorizations';
import { withEnvironmentOverrides } from '@tests/environment';

/** Stands in for the audit emitter; the cases assert how it was called. */
const emitAuditEvent = jest.fn();

/** Stands in for the log-only emitter: a line with no stored row. */
const logAuditLine = jest.fn();

jest.mock('@infrastructure/observability/audit', () => {
    const actual = jest.requireActual<typeof import('@infrastructure/observability/audit')>(
        '@infrastructure/observability/audit'
    );
    return {
        ...actual,
        emitAuditEvent: (...args: unknown[]) => emitAuditEvent(...args),
        /**
         * `requirePermission`'s step-up path calls `recordAudit`, which closes over its own
         * module's real `emitAuditEvent` — immune to the override above. Reroute it through the
         * wrapped one so this file's assertions still see it.
         */
        recordAudit: (
            context: Parameters<typeof actual.recordAudit>[0],
            fields: Parameters<typeof actual.recordAudit>[1]
        ) => {
            if (!context) return;
            emitAuditEvent(actual.buildAuditEvent(context, fields));
        },
        // The log-only twin, rerouted for the same reason, into its own spy.
        recordAuditLine: (
            context: Parameters<typeof actual.recordAuditLine>[0],
            fields: Parameters<typeof actual.recordAuditLine>[1]
        ) => {
            if (!context) return;
            logAuditLine(actual.buildAuditEvent(context, fields));
        }
    };
});

/** The current time in epoch seconds, as a token claim carries it. */
const NOW = () => Math.floor(Date.now() / 1000);

/** A request stub; a case overrides only the fields it tests. */
const makeRequest = (context: AuthContext) =>
    asStub<Request>({
        authContext: context,
        caller: callerInScope(context, 'tenant'),
        credentialKind: 'session',
        path: '/users/u1',
        method: 'DELETE',
        headers: {}
    });

/** A response stub that records what the code under test sets and sends. */
const makeResponse = makeResponseStub;

beforeEach(() => emitAuditEvent.mockClear());

describe('a key that demands step-up', () => {
    it('lets a freshly proved caller through', () => {
        const next = jest.fn();

        requirePermission('delete', 'User')(
            makeRequest({ ...asAdmin('u1'), authTime: NOW() }),
            makeResponse(),
            asStub<NextFunction>(next)
        );

        expect(next).toHaveBeenCalledTimes(1);
    });

    it('challenges a caller whose session is too old, with 401 rather than 403', () => {
        const response = makeResponse();
        const next = jest.fn();

        requirePermission('delete', 'User')(
            // Yesterday. `authTime` is carried from the token's own claim, never derived.
            makeRequest({ ...asAdmin('u1'), authTime: NOW() - 86_400 }),
            response,
            asStub<NextFunction>(next)
        );

        /**
         * 401 because the status names the client's next move, and "authenticate and try again"
         * is the literal definition of step-up.
         */
        expect(response.status).toHaveBeenCalledWith(401);
        expect(next).not.toHaveBeenCalled();
    });

    it('reads the tier window per request, so a changed setting moves the line', () =>
        withEnvironmentOverrides({ NODE_REAUTH_TIME_CRITICAL: '60' }, () => {
            const response = makeResponse();

            requirePermission('delete', 'User')(
                makeRequest({ ...asAdmin('u1'), authTime: NOW() - 61 }),
                response,
                asStub<NextFunction>(jest.fn())
            );

            expect(response.json).toHaveBeenCalledWith(
                expect.objectContaining({
                    errors: [expect.objectContaining({ details: { maxAge: 60 } })]
                })
            );

            return Promise.resolve();
        }));

    it('carries both dialects of the challenge', () => {
        const response = makeResponse();

        requirePermission('delete', 'User')(
            makeRequest({ ...asAdmin('u1'), authTime: 0 }),
            response,
            asStub<NextFunction>(jest.fn())
        );

        /**
         * The header for anything that speaks OAuth; the envelope code for this app's own clients,
         * which read `errors[].code` and never the header.
         */
        expect(response.setHeader).toHaveBeenCalledWith(
            'WWW-Authenticate',
            expect.stringContaining('insufficient_user_authentication')
        );
        expect(response.json).toHaveBeenCalledWith(
            expect.objectContaining({
                errors: expect.arrayContaining([
                    expect.objectContaining({ code: 'REAUTH_REQUIRED' })
                ])
            })
        );
    });

    it('records that the challenge was demanded, and for which key', () => {
        requirePermission('delete', 'User')(
            makeRequest({ ...asAdmin('u1'), authTime: 0 }),
            makeResponse(),
            asStub<NextFunction>(jest.fn())
        );

        expect(emitAuditEvent).toHaveBeenCalledWith(
            expect.objectContaining({
                action: 'security.reauth_required',
                outcome: 'failure',
                metadata: expect.objectContaining({
                    permission: 'delete:User',
                    tier: 'critical'
                })
            })
        );
    });

    it('refuses a caller without the key rather than challenging them', () => {
        const response = makeResponse();

        requirePermission('delete', 'User')(
            makeRequest({ ...asCustomer('u1'), authTime: 0 }),
            response,
            asStub<NextFunction>(jest.fn())
        );

        /**
         * 403, not 401. Telling somebody to re-authenticate for an action they could never take
         * either way hands them a fact about the model they had not earned.
         */
        expect(response.status).toHaveBeenCalledWith(403);
        expect(emitAuditEvent).toHaveBeenCalledWith(
            expect.objectContaining({ action: 'security.forbidden' })
        );
    });
});

describe('a key that does not demand step-up', () => {
    it('lets an ancient session through', () => {
        const next = jest.fn();

        requirePermission('update', 'User')(
            makeRequest({ ...asAdmin('u1'), authTime: 0 }),
            makeResponse(),
            asStub<NextFunction>(next)
        );

        /**
         * A challenge people learn to dismiss protects nothing, which is why almost no key
         * carries one.
         */
        expect(next).toHaveBeenCalledTimes(1);
    });
});

/** The first audited row's reason, or `undefined` when nothing was audited. */
const auditedReason = (): unknown =>
    (emitAuditEvent.mock.calls[0]?.[0] as { metadata?: { reason?: unknown } } | undefined)?.metadata
        ?.reason;

/** The request a personal token leaves behind: its owner's context, never a fresh login. */
const makeTokenRequest = () =>
    asStub<Request>({
        authContext: { ...asAdmin('u1'), authTime: 0, amr: [], tokenRules: ['update:Note'] },
        caller: callerInScope({ ...asAdmin('u1'), tokenRules: ['update:Note'] }, 'tenant'),
        credentialId: 'pat_abcdefgh',
        credentialKind: 'personal_token',
        path: '/notes/n1',
        method: 'PUT',
        headers: {}
    });

describe('requireFreshAuth with no session on the request', () => {
    it('refuses an API key as forbidden and audits why, since a key cannot step up', () => {
        const response = makeResponse();
        const next = jest.fn();

        requireFreshAuth('critical')(
            asStub<Request>({
                caller: callerInScope(asAdmin('u1'), 'tenant'),
                credentialId: 'key-1',
                credentialKind: 'api_key',
                path: '/users/u1',
                method: 'PUT',
                headers: {}
            }),
            response,
            asStub<NextFunction>(next)
        );

        expect(response.status).toHaveBeenCalledWith(403);
        expect(response.json.mock.calls[0]?.[0]).toMatchObject({
            errors: [{ code: 'FORBIDDEN' }]
        });
        expect(auditedReason()).toBe('credential_cannot_step_up');
        expect(next).not.toHaveBeenCalled();
    });

    // Also stops a route that forgets `isAuth` from crashing.
    it('answers a request with no caller at all 401 and logs it as unauthenticated, without a row', () => {
        const response = makeResponse();
        const next = jest.fn();

        requireFreshAuth('critical')(
            asStub<Request>({ path: '/users/u1', method: 'PUT', headers: {} }),
            response,
            asStub<NextFunction>(next)
        );

        expect(response.status).toHaveBeenCalledWith(401);
        expect(emitAuditEvent).not.toHaveBeenCalled();
        expect(logAuditLine).toHaveBeenCalledTimes(1);
        expect(next).not.toHaveBeenCalled();
    });
});

describe('a personal token and step-up', () => {
    beforeEach(() => {
        emitAuditEvent.mockClear();
    });

    it('is refused 403 by requireFreshAuth, audited as a credential that cannot step up', () => {
        const next = jest.fn();
        // The same token passes the guard of a rule with no step-up first.
        requirePermission('update', 'Note')(
            makeTokenRequest(),
            makeResponse(),
            asStub<NextFunction>(next)
        );
        expect(next).toHaveBeenCalledTimes(1);

        const response = makeResponse();
        const refused = jest.fn();
        requireFreshAuth('critical')(makeTokenRequest(), response, asStub<NextFunction>(refused));

        expect(response.status).toHaveBeenCalledWith(403);
        expect(response.setHeader).not.toHaveBeenCalledWith('WWW-Authenticate', expect.anything());
        expect(auditedReason()).toBe('credential_cannot_step_up');
        expect(refused).not.toHaveBeenCalled();
    });

    it('is refused 403 by requireFreshAuthWhen once its predicate asks for a fresh login, and passes when it does not', () => {
        const passed = jest.fn();
        requireFreshAuthWhen(() => false, 'sensitive')(
            makeTokenRequest(),
            makeResponse(),
            asStub<NextFunction>(passed)
        );
        expect(passed).toHaveBeenCalledTimes(1);

        const response = makeResponse();
        const refused = jest.fn();
        requireFreshAuthWhen(() => true, 'sensitive')(
            makeTokenRequest(),
            response,
            asStub<NextFunction>(refused)
        );

        expect(response.status).toHaveBeenCalledWith(403);
        expect(auditedReason()).toBe('credential_cannot_step_up');
        expect(refused).not.toHaveBeenCalled();
    });

    it('is refused 403, not challenged, even with a context that looks as fresh as a login', () => {
        const request = makeTokenRequest();
        request.authContext = {
            ...asAdmin('u1'),
            authTime: Math.floor(Date.now() / 1000),
            amr: ['pwd']
        };
        const response = makeResponse();

        requireFreshAuth('critical')(request, response, asStub<NextFunction>(jest.fn()));

        expect(response.status).toHaveBeenCalledWith(403);
    });
});

describe('requireFreshAuth with a caller and no credential kind', () => {
    it('refuses 403 a context that carries no kind, and passes the same context once it says session', () => {
        const context = { ...asAdmin('u1'), authTime: Math.floor(Date.now() / 1000) };
        const request = asStub<Request>({
            authContext: context,
            caller: callerInScope(context, 'tenant'),
            path: '/notes/n1',
            method: 'PUT',
            headers: {}
        });
        const response = makeResponse();
        const next = jest.fn();

        requireFreshAuth('critical')(request, response, asStub<NextFunction>(next));
        expect(response.status).toHaveBeenCalledWith(403);
        expect(next).not.toHaveBeenCalled();

        request.credentialKind = 'session';
        requireFreshAuth('critical')(request, makeResponse(), asStub<NextFunction>(next));
        expect(next).toHaveBeenCalledTimes(1);
    });
});
