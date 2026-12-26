/**
 * @module
 * `oauth/providers/github.ts` — the authorize URL, and the three-call token exchange (token, user,
 * emails). `fetch` is mocked throughout, once per call in the order the provider makes them.
 */

import { isOAuthProviderConfigured } from '../../oauth/config';
import { githubOAuthProvider } from '../../oauth/providers/github';
import { setEnvironment } from '@tests/environment';

/** The client id every case below asserts reaches GitHub, in the URL or the token exchange. */
const CLIENT_ID = 'test-github-client-id';

/** Where GitHub is told to send the user back — asserted verbatim, not parsed. */
const REDIRECT_URI = 'https://api.test/account/oauth/github/callback';

/** One mocked `fetch` result. `ok = false` is how a case makes GitHub answer a 400. */
const jsonResponse = (body: unknown, ok = true): Response =>
    // A real `Response`: the provider reads the body through a stream with a byte cap.
    Response.json(body, { status: ok ? 200 : 400 });

/** The `iss` GitHub adds to its redirect (RFC 9207), url-encoded as it arrives. */
const ISS = 'iss=https%3A%2F%2Fgithub.com%2Flogin%2Foauth';

/** What GitHub's redirect back carried. */
const CALLBACK = new URL(`${REDIRECT_URI}?code=a-code&state=the-state&${ISS}`);

/** What the attempt kept at the start. */
const EXPECTED = { state: 'the-state', codeVerifier: 'the-verifier' };

/** A successful token-endpoint answer, shaped the way GitHub sends it. */
const TOKEN = { access_token: 'gh-token', token_type: 'bearer', scope: 'read:user,user:email' };

/** One redemption of the callback every case starts from. */
const exchange = () => githubOAuthProvider.exchangeCode(CALLBACK, EXPECTED);

beforeEach(() => {
    setEnvironment({ NODE_OAUTH_GITHUB_CLIENT_ID: CLIENT_ID });
    setEnvironment({ NODE_OAUTH_GITHUB_CLIENT_SECRET: 'test-github-client-secret' });
});

afterEach(() => {
    jest.restoreAllMocks();
});

describe('github provider configuration', () => {
    it('is true once both env vars are set', () => {
        expect(isOAuthProviderConfigured('github')).toBe(true);
    });

    it('is false when either half is missing', () => {
        setEnvironment({ NODE_OAUTH_GITHUB_CLIENT_ID: undefined });
        expect(isOAuthProviderConfigured('github')).toBe(false);
    });
});

describe('githubOAuthProvider.authorizeUrl', () => {
    it('points at the consent screen with the client id, redirect, state and PKCE challenge carried along', () => {
        const url = new URL(
            githubOAuthProvider.authorizeUrl('the-state', REDIRECT_URI, 'the-challenge')
        );

        expect(url.origin + url.pathname).toBe('https://github.com/login/oauth/authorize');
        expect(url.searchParams.get('client_id')).toBe(CLIENT_ID);
        expect(url.searchParams.get('redirect_uri')).toBe(REDIRECT_URI);
        expect(url.searchParams.get('state')).toBe('the-state');
        expect(url.searchParams.get('scope')).toContain('user:email');
        expect(url.searchParams.get('code_challenge')).toBe('the-challenge');
        expect(url.searchParams.get('code_challenge_method')).toBe('S256');
    });
});

describe('githubOAuthProvider.exchangeCode', () => {
    const user = {
        id: 42,
        login: 'ada',
        name: 'Ada Lovelace',
        avatar_url: 'https://example.com/a.png'
    };
    const emails = [
        { email: 'ada-private@users.noreply.github.com', primary: false, verified: true },
        { email: 'ada@example.com', primary: true, verified: true }
    ];

    it('resolves the identity from the profile and the PRIMARY email', async () => {
        jest.spyOn(globalThis, 'fetch')
            .mockResolvedValueOnce(jsonResponse(TOKEN))
            .mockResolvedValueOnce(jsonResponse(user))
            .mockResolvedValueOnce(jsonResponse(emails));

        const identity = await exchange();

        expect(identity).toEqual({
            providerId: '42',
            email: 'ada@example.com',
            emailVerified: true,
            name: 'Ada Lovelace',
            imageUrl: 'https://example.com/a.png'
        });
    });

    it('sends the code, the PKCE verifier and the redirect to the token endpoint, with the secret in the body', async () => {
        const spy = jest
            .spyOn(globalThis, 'fetch')
            .mockResolvedValueOnce(jsonResponse(TOKEN))
            .mockResolvedValueOnce(jsonResponse(user))
            .mockResolvedValueOnce(jsonResponse(emails));

        await exchange();

        const [url, init] = spy.mock.calls[0] ?? [];
        // The library sends a form body: a string or a `URLSearchParams`, both read the same way.
        const body = new URLSearchParams(init?.body as string | URLSearchParams);
        expect(url).toBe('https://github.com/login/oauth/access_token');
        expect(new Headers(init?.headers).get('accept')).toBe('application/json');
        expect(body.get('code')).toBe('a-code');
        expect(body.get('code_verifier')).toBe('the-verifier');
        expect(body.get('redirect_uri')).toBe(REDIRECT_URI);
        expect(body.get('client_id')).toBe(CLIENT_ID);
        expect(body.get('client_secret')).toBe('test-github-client-secret');
    });

    it('refuses a callback whose state is not the one this attempt made, before any request', async () => {
        const spy = jest.spyOn(globalThis, 'fetch');

        await expect(
            githubOAuthProvider.exchangeCode(
                new URL(`${REDIRECT_URI}?code=a-code&state=forged&${ISS}`),
                EXPECTED
            )
        ).rejects.toThrow();
        expect(spy).not.toHaveBeenCalled();
    });

    it('falls back to the login when the profile carries no display name', async () => {
        jest.spyOn(globalThis, 'fetch')
            .mockResolvedValueOnce(jsonResponse(TOKEN))
            .mockResolvedValueOnce(jsonResponse({ ...user, name: null }))
            .mockResolvedValueOnce(jsonResponse(emails));

        await expect(exchange()).resolves.toMatchObject({ name: 'ada' });
    });

    it('surfaces an unverified primary email rather than hiding it', async () => {
        jest.spyOn(globalThis, 'fetch')
            .mockResolvedValueOnce(jsonResponse(TOKEN))
            .mockResolvedValueOnce(jsonResponse(user))
            .mockResolvedValueOnce(
                jsonResponse([{ email: 'ada@example.com', primary: true, verified: false }])
            );

        await expect(exchange()).resolves.toMatchObject({ emailVerified: false });
    });

    it('rejects when no email is marked primary', async () => {
        jest.spyOn(globalThis, 'fetch')
            .mockResolvedValueOnce(jsonResponse(TOKEN))
            .mockResolvedValueOnce(jsonResponse(user))
            .mockResolvedValueOnce(
                jsonResponse([{ email: 'ada@example.com', primary: false, verified: true }])
            );

        await expect(exchange()).rejects.toThrow(/primary/);
    });

    it('never follows a redirect, on any of the three calls', async () => {
        const fetchSpy = jest
            .spyOn(globalThis, 'fetch')
            .mockResolvedValueOnce(jsonResponse(TOKEN))
            .mockResolvedValueOnce(jsonResponse(user))
            .mockResolvedValueOnce(jsonResponse(emails));

        await exchange();

        for (const [, options] of fetchSpy.mock.calls)
            expect(options).toMatchObject({ redirect: 'error' });
        expect(fetchSpy).toHaveBeenCalledTimes(3);
    });

    it('refuses an answer longer than the byte cap instead of buffering it', async () => {
        const oversized = new Response('x'.repeat(1_048_577));
        jest.spyOn(globalThis, 'fetch').mockResolvedValueOnce(oversized);

        // The library wraps what its `fetch` threw; the cap's own message rides in `cause`.
        await expect(exchange()).rejects.toHaveProperty(
            'cause.message',
            expect.stringMatching(/longer than/)
        );
    });

    it('rejects when the token exchange carries an error instead of a token', async () => {
        jest.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
            jsonResponse({ error: 'bad_verification_code' })
        );

        await expect(exchange()).rejects.toThrow();
    });

    it('rejects when the profile call answers with a non-2xx status', async () => {
        /**
         * `/user` and `/user/emails` fire together (`Promise.all`), so both need a queued
         * response even though only the first's failure is what this case is testing.
         */
        jest.spyOn(globalThis, 'fetch')
            .mockResolvedValueOnce(jsonResponse(TOKEN))
            .mockResolvedValueOnce(jsonResponse({}, false))
            .mockResolvedValueOnce(jsonResponse(emails));

        await expect(exchange()).rejects.toThrow();
    });

    /**
     * `/user` is parsed, not cast: a missing `id` must refuse, not mint the providerId
     * `"undefined"`, which every account missing it would collide onto.
     */
    it('rejects a profile response with no id, rather than minting providerId "undefined"', async () => {
        jest.spyOn(globalThis, 'fetch')
            .mockResolvedValueOnce(jsonResponse(TOKEN))
            .mockResolvedValueOnce(jsonResponse({ ...user, id: undefined }))
            .mockResolvedValueOnce(jsonResponse(emails));

        // The path, not a bare /id/: "Invalid input" also contains those letters.
        await expect(exchange()).rejects.toThrow(/"path":\s*\[\s*"id"\s*\]/);
    });

    it('refuses an emails entry whose `primary` is not a boolean, rather than trusting a truthy value', async () => {
        jest.spyOn(globalThis, 'fetch')
            .mockResolvedValueOnce(jsonResponse(TOKEN))
            .mockResolvedValueOnce(jsonResponse(user))
            .mockResolvedValueOnce(
                jsonResponse([{ email: 'ada@example.com', primary: 'yes', verified: true }])
            );

        await expect(exchange()).rejects.toThrow();
    });

    /**
     * None of the three fetch calls carried a timeout — a hung github.com held the whole
     * OAuth callback open indefinitely. `fetch` is stubbed to only ever settle when the request's
     * OWN `AbortSignal` fires, the way a real aborted fetch behaves, so this proves the signal
     * reaches the request rather than merely proving a timer exists somewhere.
     */
    it('aborts and rejects rather than waiting forever on a hung GitHub', async () => {
        jest.useFakeTimers();
        jest.spyOn(globalThis, 'fetch').mockImplementation(
            (_input, init) =>
                new Promise((_resolve, reject) => {
                    init?.signal?.addEventListener('abort', () => {
                        reject(new Error('The operation was aborted.'));
                    });
                })
        );

        const attempt = exchange();
        // The `expect` sits inside the array so the rejection is awaited as the timers fire.
        await Promise.all([expect(attempt).rejects.toThrow(), jest.runAllTimersAsync()]);

        jest.useRealTimers();
    });
});
