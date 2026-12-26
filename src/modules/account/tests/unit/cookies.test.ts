/**
 * @module
 * Auth cookies (`session/cookies.ts`) — four one-liners that together decide whether a session
 * can be stolen, asserted individually: `jwt` must be httpOnly (script access is account
 * takeover); `__Host-isAuth` must NOT be (the frontend reads it and it carries no secret), and is
 * always `secure`, as its prefix requires; the session cookie is `secure` in every environment too;
 * and clearing must repeat the same flags, or a mismatched `clearCookie` leaves the session cookie
 * in place — a logout that silently does nothing.
 */

import { asStub } from '@tests/stub';
import type { Response } from 'express';
import {
    createSessionCookie,
    destroyCredentialCookie,
    destroySessionCookie
} from '@modules/account/session/cookies';
import { setEnvironment } from '@tests/environment';
import type { Request } from 'express';
import { rememberDevice } from '@modules/account/session/device-cookie';
import {
    createContinueCookie,
    createLinkCookie,
    createLocaleCookie,
    createStateCookie,
    createVerifierCookie
} from '@modules/account/oauth/state';
import { createMfaChallengeCookie } from '@modules/account/oauth/mfa-redirect';
import { createDeletionChallengeCookie } from '@modules/account/oauth/deletion-redirect';

/** Captures the (name, value, options) triples the module hands to Express. */
const makeResponse = () =>
    asStub<
        Response & {
            cookie: jest.Mock;
            clearCookie: jest.Mock;
        }
    >({
        cookie: jest.fn(),
        clearCookie: jest.fn()
    });

beforeEach(() => {
    /**
     * Real values, so the maxAge assertions exercise the actual token-config wiring rather than
     * a mock that would agree with anything.
     */
    setEnvironment({ NODE_SESSION_TIME_SHORT: '3600' });
    setEnvironment({ NODE_TOKEN_ACCESS_TIME: '900' });
});

describe('createSessionCookie', () => {
    it('sets the __Host-session cookie httpOnly, lax, site-wide and Domain-less', () => {
        const response = makeResponse();

        createSessionCookie(response, 'signed.jwt.value');

        const [name, value, options] = response.cookie.mock.calls[0];
        expect(name).toBe('__Host-session');
        expect(value).toBe('signed.jwt.value');
        // httpOnly is the load-bearing flag: this cookie is the credential.
        expect(options.httpOnly).toBe(true);
        expect(options.sameSite).toBe('lax');
        expect(options.path).toBe('/');
        // The `__Host-` prefix: a browser refuses the cookie with a Domain, or without Secure.
        expect(options.domain).toBeUndefined();
        expect(options.secure).toBe(true);
    });

    it('marks the cookie secure in production', () => {
        setEnvironment({ NODE_ENV: 'production' });
        const response = makeResponse();

        createSessionCookie(response, 'token');

        expect(response.cookie.mock.calls[0][2].secure).toBe(true);
    });

    it('marks the cookie secure when NODE_ENV is unset, like any server', () => {
        setEnvironment({ NODE_ENV: undefined });
        const response = makeResponse();

        createSessionCookie(response, 'token');

        expect(response.cookie.mock.calls[0][2].secure).toBe(true);
    });

    it('stays secure in development too: the __Host- prefix requires it, and browsers accept it on localhost', () => {
        setEnvironment({ NODE_ENV: 'development' });
        const response = makeResponse();

        createSessionCookie(response, 'token');

        expect(response.cookie.mock.calls[0][2].secure).toBe(true);
    });

    it('persists for the maxAge it is given', () => {
        const response = makeResponse();

        createSessionCookie(response, 'token', 3_600_000);

        expect(response.cookie.mock.calls[0][2].maxAge).toBe(3_600_000);
    });

    it('is a browser-session cookie when no maxAge is given', () => {
        const response = makeResponse();

        createSessionCookie(response, 'token');

        /**
         * No Max-Age and no Expires: the browser drops it on close. `maxAge` undefined is what
         * makes Express emit neither.
         */
        const options = response.cookie.mock.calls[0][2];
        expect(options.maxAge).toBeUndefined();
        expect(options.expires).toBeUndefined();
    });
});

/** An expiry a minute ahead, for the two cookies that last as long as the challenge they carry. */
const inAMinute = () => new Date(Date.now() + 60_000).toISOString();

/** Every setter of a cookie that a script must not read, by the cookie's name. */
const HOST_COOKIE_SETTERS: [string, (response: Response) => void][] = [
    ['__Host-session', (response) => createSessionCookie(response, 'v')],
    ['__Host-device', (response) => rememberDevice(asStub<Request>({}), response, 'a@b.example')],
    ['__Host-oauth_state', (response) => createStateCookie(response, 'v')],
    ['__Host-oauth_verifier', (response) => createVerifierCookie(response, 'v')],
    ['__Host-oauth_link', (response) => createLinkCookie(response, 'v')],
    ['__Host-oauth_continue', (response) => createContinueCookie(response, '/v')],
    ['__Host-oauth_locale', (response) => createLocaleCookie(response, 'it')],
    [
        '__Host-oauth_mfa_challenge',
        (response) => createMfaChallengeCookie(response, 'v', inAMinute())
    ],
    [
        '__Host-oauth_deletion_challenge',
        (response) => createDeletionChallengeCookie(response, 'v', inAMinute())
    ]
];

describe('every cookie a script must not read', () => {
    it.each(HOST_COOKIE_SETTERS)(
        '%s is httpOnly, Secure in development too, lax, site-wide and Domain-less',
        (name, set) => {
            setEnvironment({
                NODE_ENV: 'development',
                NODE_DEVICE_COOKIE_SECRET: 'a-device-cookie-secret-for-tests'
            });
            const response = makeResponse();

            set(response);

            const [setName, , options] = response.cookie.mock.calls[0];
            expect(setName).toBe(name);
            expect(options).toMatchObject({
                httpOnly: true,
                secure: true,
                sameSite: 'lax',
                path: '/'
            });
            expect(options).not.toHaveProperty('domain');
        }
    );
});

describe('the two cookies that last as long as the challenge they carry', () => {
    afterEach(() => {
        jest.useRealTimers();
    });

    it.each<[string, typeof createMfaChallengeCookie]>([
        ['__Host-oauth_mfa_challenge', createMfaChallengeCookie],
        ['__Host-oauth_deletion_challenge', createDeletionChallengeCookie]
    ])('%s ends with the challenge, and at once when that is already over', (_name, set) => {
        jest.useFakeTimers({ now: new Date('2026-01-01T00:00:00Z') });
        const response = makeResponse();

        set(response, 'v', '2026-01-01T00:01:30Z');
        set(response, 'v', '2025-12-31T23:59:00Z');

        const maxAges = response.cookie.mock.calls.map((call) => call[2].maxAge);
        expect(maxAges).toEqual([90_000, 0]);
    });
});

describe('destroySessionCookie', () => {
    it('clears __Host-session with the same flags it was set with', () => {
        const response = makeResponse();

        destroySessionCookie(response);

        const [name, options] = response.clearCookie.mock.calls[0];
        expect(name).toBe('__Host-session');
        /**
         * A browser drops a cookie only on a matching name/path/flags triple. Any drift here is
         * a logout that appears to succeed and leaves the session alive.
         */
        expect(options).toEqual(
            expect.objectContaining({ httpOnly: true, sameSite: 'lax', path: '/' })
        );
    });

    it('matches the production secure flag when clearing', () => {
        setEnvironment({ NODE_ENV: 'production' });
        const response = makeResponse();

        destroySessionCookie(response);

        expect(response.clearCookie.mock.calls[0][1].secure).toBe(true);
    });
});

describe('destroyCredentialCookie', () => {
    it('clears __Host-session with the host flags and leaves the __Host-isAuth hint', () => {
        const response = makeResponse();

        destroyCredentialCookie(response);

        expect(response.clearCookie).toHaveBeenCalledTimes(1);
        const [name, options] = response.clearCookie.mock.calls[0];
        expect(name).toBe('__Host-session');
        expect(options).toEqual(
            expect.objectContaining({ httpOnly: true, secure: true, sameSite: 'lax', path: '/' })
        );
    });
});

describe('the __Host-isAuth hint set with the session cookie', () => {
    it('is a readable hint rather than a credential', () => {
        const response = makeResponse();

        createSessionCookie(response, 'token', 3_600_000);

        const [name, value, options] = response.cookie.mock.calls[1];
        expect(name).toBe('__Host-isAuth');
        expect(value).toBe('true');
        /**
         * Deliberately NOT httpOnly: the frontend has to read it. Asserted explicitly so the
         * two cookies can never be "hardened" into each other's role by mistake.
         */
        expect(options.httpOnly).toBeUndefined();
        expect(options.secure).toBe(true);
        expect(options.sameSite).toBe('lax');
        expect(options.path).toBe('/');
    });

    it('expires in step with the refresh cookie it describes', () => {
        const response = makeResponse();

        createSessionCookie(response, 'token', 3_600_000);

        /**
         * Equal, so the UI shows no signed-in state once the credential has expired. A dead
         * session is different on purpose: it is cleared alone and the restore removes the hint.
         */
        expect(response.cookie.mock.calls[1][2].maxAge).toBe(3_600_000);
    });

    it('is a browser-session cookie too when the session cookie is', () => {
        const response = makeResponse();

        createSessionCookie(response, 'token');

        expect(response.cookie.mock.calls[1][2].maxAge).toBeUndefined();
    });
});

describe('the __Host-isAuth hint cleared with the session cookie', () => {
    it('is cleared on the same path it was set', () => {
        const response = makeResponse();

        destroySessionCookie(response);

        expect(response.clearCookie).toHaveBeenCalledWith('__Host-isAuth', {
            path: '/',
            secure: true
        });
    });
});
