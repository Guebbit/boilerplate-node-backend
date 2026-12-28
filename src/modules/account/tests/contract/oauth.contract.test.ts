/**
 * @module
 * Contract tests for the OAuth surface: `GET /config`'s providers are in `tests/contract/config.contract.test.ts`; this is the full
 * start → callback round trip through the `fake` provider — the same path a Cypress spec walks
 * against a real browser, exercised here against the real routes, the real CSRF cookie, and a
 * real database. Registers `fake` the way the development doubles do: production seeds no such
 * entry, so this suite has to put it there itself.
 */

import '@tests/contract';
import { setupTestDb } from '@tests/setup-test-db';
import { api, bearerForCookie, staleBearerFor } from '@tests/http';
import { setCookie, cookieHeader } from '@tests/cookies';
import { codeFor } from '@tests/totp';
import { createUser, userRepository } from '@modules/users/tests/factories';
import { mintSession } from '../factories';
import { registerOAuthProvider } from '../../oauth/providers';
import { fakeOAuthProvider } from '@scenarios/support/doubles/account/oauth-fake';
import { claimedAmr } from './support';

setupTestDb();

afterEach(() => jest.useRealTimers());

/** The fake provider, but answering an address the provider itself has not verified. */
const unverifiedOAuthProvider = {
    ...fakeOAuthProvider,
    name: 'fake-unverified',
    exchangeCode: (...args: Parameters<typeof fakeOAuthProvider.exchangeCode>) =>
        fakeOAuthProvider.exchangeCode(...args).then((identity) => ({
            ...identity,
            emailVerified: false
        }))
};

beforeAll(() => {
    registerOAuthProvider('fake', () => fakeOAuthProvider);
    registerOAuthProvider('fake-unverified', () => unverifiedOAuthProvider);
});

/**
 * A start response's `state` and `verifier` cookies, as one `Cookie` request header — both are
 * needed to redeem a callback since PKCE landed beside the CSRF check.
 */
const attemptCookies = (start: { headers: Record<string, unknown> }): string =>
    cookieHeader(start, '__Host-oauth_state', '__Host-oauth_verifier');

describe('GET /account/oauth/:provider', () => {
    // `constructor` is a name every plain object answers to: a lookup in one would find, and run, it.
    it.each(['not-a-real-provider', 'constructor'])(
        'answers 404 for a provider this deployment never configured (%s)',
        async (name) => {
            const response = await api().get(`/account/oauth/${name}`);

            expect(response.status).toBe(404);
            expect(response.type).toBe('application/problem+json');
        }
    );

    it('redirects to the consent step and sets the CSRF state and PKCE verifier cookies', async () => {
        const response = await api().get('/account/oauth/fake');

        expect(response.status).toBe(302);
        expect(response.headers.location).toContain('/account/oauth/fake/callback');
        expect(setCookie(response, '__Host-oauth_state')).toBeTruthy();
        expect(setCookie(response, '__Host-oauth_verifier')).toBeTruthy();
    });

    it.each(['__Host-oauth_state', '__Host-oauth_verifier'])(
        'sets %s for five minutes, Secure, httpOnly and SameSite=Lax',
        async (name) => {
            const response = await api().get('/account/oauth/fake');

            const cookie = setCookie(response, name)!;
            expect(cookie).toMatch(/Max-Age=300(;|$)/i);
            expect(cookie).toMatch(/;\s*Secure/i);
            expect(cookie).toMatch(/HttpOnly/i);
            expect(cookie).toMatch(/SameSite=Lax/i);
        }
    );

    it('saves a same-origin `continue` as a cookie of its own', async () => {
        const response = await api().get('/account/oauth/fake?continue=%2Fcheckout');

        expect(setCookie(response, '__Host-oauth_continue')).toMatch(
            /__Host-oauth_continue=%2Fcheckout;/
        );
    });

    it('keeps the query and hash of a same-origin `continue`', async () => {
        const response = await api().get(
            `/account/oauth/fake?continue=${encodeURIComponent('/en/notes?page=2#top')}`
        );

        expect(setCookie(response, '__Host-oauth_continue')).toContain(
            encodeURIComponent('/en/notes?page=2#top')
        );
    });

    it('saves a `locale` tag as a cookie of its own', async () => {
        const response = await api().get('/account/oauth/fake?locale=it');

        expect(setCookie(response, '__Host-oauth_locale')).toMatch(/__Host-oauth_locale=it;/);
    });

    it('drops a `locale` that is not a tag rather than saving it', async () => {
        const response = await api().get(
            `/account/oauth/fake?locale=${encodeURIComponent('https://evil.example')}`
        );

        expect(response.status).toBe(302);
        expect(setCookie(response, '__Host-oauth_locale')).toBeUndefined();
    });

    it.each([
        ['a protocol-relative address', '%2F%2Fevil.example'],
        ['an absolute URL', encodeURIComponent('https://evil.example/phish')],
        ['a path with no leading slash', 'checkout'],
        ['dot segments that resolve to a protocol-relative address', '%2F..%2F%2Fevil.example']
    ])('drops an invalid `continue` (%s) rather than saving it', async (_label, continueTo) => {
        const response = await api().get(`/account/oauth/fake?continue=${continueTo}`);

        expect(response.status).toBe(302);
        expect(setCookie(response, '__Host-oauth_continue')).toBeUndefined();
    });
});

describe('GET /account/oauth/:provider/callback', () => {
    it('answers 404 for a provider this deployment never configured', async () => {
        const response = await api().get('/account/oauth/not-a-real-provider/callback');

        expect(response.status).toBe(404);
    });

    it('answers 400 when the state cookie is missing entirely', async () => {
        const start = await api().get('/account/oauth/fake');
        const callbackUrl = new URL(start.headers.location);

        // The verifier rides along: without it the PKCE check answers the same 400 by itself.
        const response = await api()
            .get(callbackUrl.pathname + callbackUrl.search)
            .set('Cookie', cookieHeader(start, '__Host-oauth_verifier'));

        expect(response.status).toBe(400);
    });

    it('answers 400 when the state does not match the cookie, and clears it', async () => {
        const start = await api().get('/account/oauth/fake');
        const stateCookie = setCookie(start, '__Host-oauth_state')!;

        const response = await api()
            .get('/account/oauth/fake/callback?code=fake-oauth-code&state=not-the-real-state')
            .set('Cookie', stateCookie);

        expect(response.status).toBe(400);
        // Cleared even on failure, so a retried callback can't replay the same state twice.
        expect(setCookie(response, '__Host-oauth_state')).toMatch(/__Host-oauth_state=;/);
    });

    it('ignores planted unprefixed state and verifier cookies: a sibling host cannot win the handshake', async () => {
        const response = await api()
            .get('/account/oauth/fake/callback?code=fake-oauth-code&state=fake.planted')
            .set('Cookie', 'oauth_state=fake.planted; oauth_verifier=planted');

        expect(response.status).toBe(400);
        expect(setCookie(response, '__Host-session')).toBeUndefined();
    });

    it('answers 400 when the verifier cookie is missing, without ever reaching the token exchange', async () => {
        const start = await api().get('/account/oauth/fake');
        const stateCookie = setCookie(start, '__Host-oauth_state')!.split(';', 1)[0];
        const callbackUrl = new URL(start.headers.location);

        /**
         * The state cookie rides along, the verifier does not — the trap the build order warns
         * about: this must fail closed, not silently redeem the code with no PKCE at all.
         */
        const response = await api()
            .get(callbackUrl.pathname + callbackUrl.search)
            .set('Cookie', stateCookie);

        expect(response.status).toBe(400);
        expect(setCookie(response, '__Host-oauth_state')).toMatch(/__Host-oauth_state=;/);
    });

    it('completes the round trip: session cookies set, user created, redirected to the frontend', async () => {
        const start = await api().get('/account/oauth/fake');
        const callbackUrl = new URL(start.headers.location);

        const response = await api()
            .get(callbackUrl.pathname + callbackUrl.search)
            .set('Cookie', attemptCookies(start));

        expect(response.status).toBe(302);
        expect(response.headers.location).toBe('http://localhost:8080/oauth/callback');
        expect(setCookie(response, '__Host-session')).toBeTruthy();
        expect(setCookie(response, '__Host-isAuth')).toBeTruthy();
        // No "remember me" box on a provider round trip: browser-session cookies.
        expect(setCookie(response, '__Host-session')).not.toMatch(/max-age=|expires=/i);
        expect(setCookie(response, '__Host-isAuth')).not.toMatch(/max-age=|expires=/i);
        // A completed login marks the browser familiar, as the password path does.
        expect(setCookie(response, '__Host-device')).toBeTruthy();

        const created = await userRepository.findOne({ email: 'oauth.demo@example.com' });
        expect(created).not.toBeNull();
        expect(created?.verifiedAt).toBeInstanceOf(Date);
        // The notice beside the provider buttons is the acceptance, so the record carries it.
        expect(created?.termsAcceptedAt).toBeInstanceOf(Date);
        expect(created?.termsVersion).toBe('1');
    });

    it('clears the state and verifier cookies after a successful callback', async () => {
        const response = await fakeLogin();

        expect(response.status).toBe(302);
        expect(setCookie(response, '__Host-oauth_state')).toMatch(/__Host-oauth_state=;/);
        expect(setCookie(response, '__Host-oauth_verifier')).toMatch(/__Host-oauth_verifier=;/);
    });

    it('sends an address the provider has not verified to `email_unverified`, with no session', async () => {
        const response = await fakeLogin(undefined, 'fake-unverified');

        expect(response.status).toBe(302);
        expect(new URL(response.headers.location).searchParams.get('error')).toBe(
            'email_unverified'
        );
        expect(setCookie(response, '__Host-session')).toBeUndefined();
    });

    it.each([
        ['banned', { active: false }],
        ['soft-deleted', { deletedAt: new Date() }]
    ])(
        'sends a %s account to `provider_error`, so the caller learns nothing of its state',
        async (_label, state) => {
            const user = await createUser({
                email: 'oauth.demo@example.com',
                verifiedAt: new Date(),
                ...state
            });
            await userRepository.linkOAuthAccount(user.id, {
                provider: 'fake',
                providerId: 'fake-oauth-subject',
                connectedAt: new Date()
            });

            const response = await fakeLogin();

            expect(response.status).toBe(302);
            expect(new URL(response.headers.location).searchParams.get('error')).toBe(
                'provider_error'
            );
            expect(setCookie(response, '__Host-session')).toBeUndefined();
        }
    );

    it('carries a saved `continue` through to the frontend redirect, and clears the cookie', async () => {
        const start = await api().get('/account/oauth/fake?continue=%2Fcheckout');
        const callbackUrl = new URL(start.headers.location);

        const response = await api()
            .get(callbackUrl.pathname + callbackUrl.search)
            .set(
                'Cookie',
                cookieHeader(
                    start,
                    '__Host-oauth_state',
                    '__Host-oauth_verifier',
                    '__Host-oauth_continue'
                )
            );

        expect(response.status).toBe(302);
        const location = new URL(response.headers.location);
        expect(location.searchParams.get('continue')).toBe('/checkout');
        expect(setCookie(response, '__Host-oauth_continue')).toMatch(/__Host-oauth_continue=;/);
    });

    it('carries a saved `locale` through to the frontend redirect, and clears the cookie', async () => {
        const start = await api().get('/account/oauth/fake?locale=it');
        const callbackUrl = new URL(start.headers.location);

        const response = await api()
            .get(callbackUrl.pathname + callbackUrl.search)
            .set(
                'Cookie',
                cookieHeader(
                    start,
                    '__Host-oauth_state',
                    '__Host-oauth_verifier',
                    '__Host-oauth_locale'
                )
            );

        expect(response.status).toBe(302);
        const location = new URL(response.headers.location);
        expect(location.searchParams.get('locale')).toBe('it');
        expect(location.searchParams.has('continue')).toBe(false);
        expect(setCookie(response, '__Host-oauth_locale')).toMatch(/__Host-oauth_locale=;/);
    });

    it('carries the saved `locale` on a failure redirect too, so the error page speaks it', async () => {
        const start = await api().get('/account/oauth/fake?locale=it');
        const callbackUrl = new URL(start.headers.location);
        const state = callbackUrl.searchParams.get('state');

        const response = await api()
            .get(`${callbackUrl.pathname}?state=${state}&error=access_denied`)
            .set(
                'Cookie',
                cookieHeader(
                    start,
                    '__Host-oauth_state',
                    '__Host-oauth_verifier',
                    '__Host-oauth_locale'
                )
            );

        const location = new URL(response.headers.location);
        expect(location.searchParams.get('error')).toBe('access_denied');
        expect(location.searchParams.get('locale')).toBe('it');
    });

    it('never honors a forged `locale` cookie the start controller never validated', async () => {
        const start = await api().get('/account/oauth/fake');
        const callbackUrl = new URL(start.headers.location);

        const response = await api()
            .get(callbackUrl.pathname + callbackUrl.search)
            .set(
                'Cookie',
                `${cookieHeader(start, '__Host-oauth_state', '__Host-oauth_verifier')}; __Host-oauth_locale=//evil.example`
            );

        expect(response.status).toBe(302);
        expect(new URL(response.headers.location).searchParams.has('locale')).toBe(false);
    });

    it('falls back to the plain landing page when no `continue` was saved', async () => {
        const response = await fakeLogin();

        const location = new URL(response.headers.location);
        expect(location.searchParams.has('continue')).toBe(false);
    });

    it('never honors a forged `continue` cookie the start controller never validated', async () => {
        const start = await api().get('/account/oauth/fake');
        const callbackUrl = new URL(start.headers.location);

        /**
         * A raw HTTP client can set any cookie it likes on the callback request directly —
         * `httpOnly` only keeps a BROWSER's own script off it, not a client that skips the
         * browser. The callback must re-validate, not trust the cookie on its name alone.
         */
        const response = await api()
            .get(callbackUrl.pathname + callbackUrl.search)
            .set(
                'Cookie',
                `${cookieHeader(start, '__Host-oauth_state', '__Host-oauth_verifier')}; __Host-oauth_continue=//evil.example`
            );

        expect(response.status).toBe(302);
        const location = new URL(response.headers.location);
        expect(location.searchParams.has('continue')).toBe(false);
    });

    it('logs the SAME account in on a second attempt rather than creating another one', async () => {
        for (let attempt = 0; attempt < 2; attempt += 1) {
            const start = await api().get('/account/oauth/fake');
            const callbackUrl = new URL(start.headers.location);
            /**
             * Sequential on purpose: the second attempt only matters once the first has actually
             * landed — running them concurrently would test a race, not this.
             */
            await api()
                .get(callbackUrl.pathname + callbackUrl.search)
                .set('Cookie', attemptCookies(start));
        }

        const matches = await userRepository.count({ email: 'oauth.demo@example.com' });
        expect(matches).toBe(1);
    });

    /**
     * An admin logging in through an already-linked identity is audited/metriced as an admin, not
     * a plain user: table-driven across every login path now, in `login-paths.contract.test.ts`.
     */
});

/**
 * One full start → callback round trip through the fake provider.
 * @param continueTo - a same-origin path to request at the start, carried the whole way through.
 * @param provider - which registered provider to walk through
 */
const fakeLogin = async (continueTo?: string, provider = 'fake') => {
    const query = continueTo ? `?continue=${encodeURIComponent(continueTo)}` : '';
    const start = await api().get(`/account/oauth/${provider}${query}`);
    const callbackUrl = new URL(start.headers.location);
    const cookies = continueTo
        ? cookieHeader(
              start,
              '__Host-oauth_state',
              '__Host-oauth_verifier',
              '__Host-oauth_continue'
          )
        : attemptCookies(start);
    return api()
        .get(callbackUrl.pathname + callbackUrl.search)
        .set('Cookie', cookies);
};

/**
 * A deactivated or soft-deleted account's already-linked identity refusing the login, with no
 * session and no successful AUTH_LOGIN, is table-driven across every login path now, in
 * `login-paths.contract.test.ts`.
 */

describe('GET /account/oauth/:provider/callback — 2FA armed (1b)', () => {
    it('challenges instead of minting a session, and mints one only once the code is answered', async () => {
        // First login creates the OAuth-only account; enroll TOTP on it through its own session.
        const created = await fakeLogin();
        const bearer = await bearerForCookie(setCookie(created, '__Host-session')!);
        const setup = await api()
            .post('/account/2fa/methods/totp/setup')
            .set('Authorization', bearer)
            .send();
        const { secret } = setup.body as { secret: string };
        await api()
            .post('/account/2fa/methods/totp/confirm')
            .set('Authorization', bearer)
            .send({ code: await codeFor(secret, 0) });

        /**
         * Second login: the same linked identity, now with 2FA armed. `continue` must survive
         * the MFA detour too — the frontend's 2FA step forwards it on once the code is answered.
         */
        const challenged = await fakeLogin('/checkout');

        expect(challenged.status).toBe(302);
        const location = new URL(challenged.headers.location);
        expect(location.origin + location.pathname).toBe('http://localhost:8080/oauth/callback');
        expect(location.searchParams.get('mfaRequired')).toBe('1');
        expect(location.searchParams.get('continue')).toBe('/checkout');
        expect(location.searchParams.get('expiresAt')).toEqual(expect.any(String));
        const methods = JSON.parse(location.searchParams.get('methods')!) as { method: string }[];
        expect(methods.map((m) => m.method)).toEqual(['totp']);
        // No session — the whole point of 1b.
        expect(setCookie(challenged, '__Host-session')).toBeUndefined();
        expect(setCookie(challenged, '__Host-isAuth')).toBeUndefined();
        expect(setCookie(challenged, '__Host-oauth_mfa_challenge')).toBeTruthy();

        /**
         * The challenge token never left the server — only its cookie did. `code` alone in the
         * body, carrying the cookie, is what a real browser can actually do here.
         */
        const finished = await api()
            .post('/account/login/2fa')
            .set('Cookie', setCookie(challenged, '__Host-oauth_mfa_challenge')!)
            .send({ code: await codeFor(secret, 1) });

        expect(finished.status).toBe(200);
        const user = await userRepository.findOne({ email: 'oauth.demo@example.com' });
        expect(await claimedAmr(finished, String(user?._id))).toEqual(['fake', 'otp']);
    });

    it('refuses to complete the challenge with no cookie and no challenge in the body', async () => {
        const response = await api().post('/account/login/2fa').send({ code: '000000' });

        expect(response.status).toBe(401);
    });
});

/**
 * A session for the account of `email`, in whichever session mode the suite runs: the bearer a
 * signed-in client sends, and the session cookie the browser holds beside it (the connect callback
 * is a browser navigation, so it carries the cookie and no bearer). Minted rather than logged in,
 * because the login body names its token differently in each mode.
 */
const signInAs = (email: string) =>
    userRepository
        .findForSignInByEmail(email, new Date())
        .then((user) => {
            if (!user) throw new Error(`signInAs: no account for ${email}`);
            return mintSession(user.id);
        })
        .then(({ bearer, cookie }) => ({ bearer, session: cookie }));

/** The provider names linked to an account, straight from the database. */
const linksOf = (userId: string) =>
    userRepository
        .findByIdWithCredentials(userId)
        .then((user) => (user?.oauthAccounts ?? []).map(({ provider }) => provider));

describe('a sign-in whose email matches an existing account', () => {
    it('links nothing and signs nobody in: ?error=account_exists', async () => {
        const user = await createUser({ email: 'oauth.demo@example.com', verifiedAt: new Date() });

        const response = await fakeLogin();

        expect(response.status).toBe(302);
        expect(new URL(response.headers.location).searchParams.get('error')).toBe('account_exists');
        expect(setCookie(response, '__Host-session')).toBeUndefined();
        expect(await linksOf(user.id)).toEqual([]);
    });

    it('answers ?error=account_unverified when that account never proved its own address', async () => {
        const user = await createUser({ email: 'oauth.demo@example.com', verifiedAt: undefined });

        const response = await fakeLogin();

        expect(response.status).toBe(302);
        expect(new URL(response.headers.location).searchParams.get('error')).toBe(
            'account_unverified'
        );
        expect(setCookie(response, '__Host-session')).toBeUndefined();
        expect(await linksOf(user.id)).toEqual([]);
    });

    it('answers ?error=account_unverified too while that account is locked because nobody confirmed it', async () => {
        const user = await createUser({
            email: 'oauth.demo@example.com',
            verifiedAt: undefined,
            deletedAt: new Date(),
            deletedBy: 'unverified'
        });

        const response = await fakeLogin();

        expect(response.status).toBe(302);
        expect(new URL(response.headers.location).searchParams.get('error')).toBe(
            'account_unverified'
        );
        expect(setCookie(response, '__Host-session')).toBeUndefined();
        expect(await linksOf(user.id)).toEqual([]);
    });
});

/** The connect start for `provider`, then the callback it leads to, with the cookies between. */
const connect = async (bearer: string, session: string, provider = 'fake') => {
    const start = await api()
        .post(`/account/oauth/links/${provider}?continue=%2Fprofile`)
        .set('Authorization', bearer);
    const callbackUrl = new URL(start.body.authorizeUrl as string);
    const callback = await api()
        .get(callbackUrl.pathname + callbackUrl.search)
        .set(
            'Cookie',
            `${cookieHeader(start, '__Host-oauth_state', '__Host-oauth_verifier', '__Host-oauth_link', '__Host-oauth_continue')}; ${session}`
        );
    return { start, callback };
};

describe('POST /account/oauth/links/:provider', () => {
    it('answers 404 for a provider this deployment never configured', async () => {
        await createUser({ email: 'owner@example.com', verifiedAt: new Date() });
        const { bearer } = await signInAs('owner@example.com');

        const response = await api()
            .post('/account/oauth/links/not-a-real-provider')
            .set('Authorization', bearer);

        expect(response.status).toBe(404);
    });

    it('answers the consent URL and sets the state, verifier and connect cookies', async () => {
        await createUser({ email: 'owner@example.com', verifiedAt: new Date() });
        const { bearer } = await signInAs('owner@example.com');

        const response = await api().post('/account/oauth/links/fake').set('Authorization', bearer);

        expect(response.status).toBe(200);
        expect(response.body.authorizeUrl).toContain('/account/oauth/fake/callback');
        for (const name of ['__Host-oauth_state', '__Host-oauth_verifier', '__Host-oauth_link']) {
            expect(setCookie(response, name)).toMatch(/HttpOnly/i);
            // Five minutes, the lifetime of the link token the cookie carries.
            expect(setCookie(response, name)).toMatch(/Max-Age=300(;|$)/i);
        }
    });

    it('links the provider to the signed-in account, mints no session, and sends the browser back', async () => {
        const user = await createUser({ email: 'owner@example.com', verifiedAt: new Date() });
        const { bearer, session } = await signInAs('owner@example.com');

        const { callback } = await connect(bearer, session);

        expect(callback.status).toBe(302);
        const location = new URL(callback.headers.location);
        expect(location.searchParams.get('linked')).toBe('fake');
        expect(location.searchParams.get('continue')).toBe('/profile');
        expect(location.searchParams.has('error')).toBe(false);
        expect(setCookie(callback, '__Host-session')).toBeUndefined();
        expect(setCookie(callback, '__Host-oauth_link')).toMatch(/__Host-oauth_link=;/);
        expect(await linksOf(user.id)).toEqual(['fake']);
    });

    it('refuses a provider account that already belongs to another account: ?error=already_linked', async () => {
        const holder = await createUser({ email: 'holder@example.com', verifiedAt: new Date() });
        await userRepository.linkOAuthAccount(holder.id, {
            provider: 'fake',
            providerId: 'fake-oauth-subject',
            connectedAt: new Date()
        });
        const user = await createUser({ email: 'owner@example.com', verifiedAt: new Date() });
        const { bearer, session } = await signInAs('owner@example.com');

        const { callback } = await connect(bearer, session);

        expect(new URL(callback.headers.location).searchParams.get('error')).toBe('already_linked');
        expect(await linksOf(user.id)).toEqual([]);
    });

    it('treats a replayed callback as an expired attempt: ?error=link_expired', async () => {
        await createUser({ email: 'owner@example.com', verifiedAt: new Date() });
        const { bearer, session } = await signInAs('owner@example.com');
        const start = await api().post('/account/oauth/links/fake').set('Authorization', bearer);
        const callbackUrl = new URL(start.body.authorizeUrl as string);
        const cookies = `${cookieHeader(start, '__Host-oauth_state', '__Host-oauth_verifier', '__Host-oauth_link')}; ${session}`;
        await api()
            .get(callbackUrl.pathname + callbackUrl.search)
            .set('Cookie', cookies);

        const replay = await api()
            .get(callbackUrl.pathname + callbackUrl.search)
            .set('Cookie', cookies);

        expect(new URL(replay.headers.location).searchParams.get('error')).toBe('link_expired');
    });

    it('refuses a connect callback from a browser holding no session: ?error=link_expired', async () => {
        const user = await createUser({ email: 'owner@example.com', verifiedAt: new Date() });
        const { bearer } = await signInAs('owner@example.com');
        const start = await api().post('/account/oauth/links/fake').set('Authorization', bearer);
        const callbackUrl = new URL(start.body.authorizeUrl as string);

        // The three connect cookies are all present; only the session is not.
        const callback = await api()
            .get(callbackUrl.pathname + callbackUrl.search)
            .set(
                'Cookie',
                cookieHeader(
                    start,
                    '__Host-oauth_state',
                    '__Host-oauth_verifier',
                    '__Host-oauth_link'
                )
            );

        expect(new URL(callback.headers.location).searchParams.get('error')).toBe('link_expired');
        expect(await linksOf(user.id)).toEqual([]);
    });

    it('refuses a connect callback whose session belongs to another account: ?error=link_expired', async () => {
        const owner = await createUser({ email: 'owner@example.com', verifiedAt: new Date() });
        const victim = await createUser({ email: 'victim@example.com', verifiedAt: new Date() });
        const { bearer } = await signInAs('owner@example.com');
        const { session: victimSession } = await signInAs('victim@example.com');

        // The attacker's link token and cookies, replayed in the victim's browser.
        const { callback } = await connect(bearer, victimSession);

        expect(new URL(callback.headers.location).searchParams.get('error')).toBe('link_expired');
        expect(await linksOf(owner.id)).toEqual([]);
        expect(await linksOf(victim.id)).toEqual([]);
    });

    it('needs a fresh session: a stale one is asked to prove itself again', async () => {
        const owner = await createUser({ email: 'owner@example.com', verifiedAt: new Date() });
        // A bearer whose `auth_time` is older than the sensitive window, in either session mode.
        const stale = await staleBearerFor(owner, 'sensitive');

        const response = await api().post('/account/oauth/links/fake').set('Authorization', stale);

        expect(response.status).toBe(401);
        expect(response.body.errors[0].code).toBe('REAUTH_REQUIRED');
    });
});

describe('DELETE /account/oauth/links/:provider', () => {
    // A link is a line of the caller's links list, so the answer is that list as it now stands.
    it('answers 200 with the links the account still has', async () => {
        const user = await createUser({ email: 'owner@example.com', verifiedAt: new Date() });
        for (const provider of ['fake', 'google'])
            await userRepository.linkOAuthAccount(user.id, {
                provider,
                providerId: `${provider}-subject`,
                connectedAt: new Date()
            });
        const { bearer } = await signInAs('owner@example.com');

        const response = await api()
            .delete('/account/oauth/links/fake')
            .set('Authorization', bearer);

        expect(response.status).toBe(200);
        expect(response.body.links.map(({ provider }: { provider: string }) => provider)).toEqual([
            'google'
        ]);
    });

    it('answers 404 for a provider that was never linked', async () => {
        await createUser({ email: 'owner@example.com', verifiedAt: new Date() });
        const { bearer } = await signInAs('owner@example.com');

        const response = await api()
            .delete('/account/oauth/links/fake')
            .set('Authorization', bearer);

        expect(response.status).toBe(404);
    });
});
