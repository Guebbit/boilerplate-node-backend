/**
 * @module
 * The OAuth provider registry (`oauth/providers/index.ts`) and the `fake` double
 * (`scenarios/support/doubles/account/oauth-fake.ts`) only the development doubles ever register into it.
 * Google/GitHub each get their own file for the token-exchange parsing; this one is about
 * "which providers show up at all".
 */

import {
    enabledProviders,
    resolveOAuthProvider,
    registerOAuthProvider
} from '@modules/account/oauth/providers';
import { FAKE_OAUTH_CODE, fakeOAuthProvider } from '@scenarios/support/doubles/account/oauth-fake';
import { generateCodeVerifier, codeChallengeOf } from '@modules/account/oauth/state';
import { setEnvironment, withoutEnvironmentInThisFile } from '@tests/environment';

/** Every env var a provider's "configured" check reads, restored after each test. */
const OAUTH_ENV_KEYS = [
    'NODE_OAUTH_GOOGLE_CLIENT_ID',
    'NODE_OAUTH_GOOGLE_CLIENT_SECRET',
    'NODE_OAUTH_GITHUB_CLIENT_ID',
    'NODE_OAUTH_GITHUB_CLIENT_SECRET'
] as const;

/**
 * The callback URL the controller hands a provider: the redirect URI plus the query as received.
 *
 * @param code - the `code` the provider's redirect carried
 */
const callbackWith = (code: string) =>
    new URL(`https://api.test/callback?code=${encodeURIComponent(code)}&state=the-state`);

describe('the OAuth provider registry', () => {
    withoutEnvironmentInThisFile(OAUTH_ENV_KEYS);

    // The registry is module-level and has no unregister: a factory returning undefined is skipped by
    // `enabledProviders`, so this takes `fake` back out of the way of whichever case runs next.
    afterEach(() => {
        registerOAuthProvider('fake', () => undefined);
    });

    it('lists nothing when no credentials are set and nothing else is registered', () => {
        expect(enabledProviders()).toEqual([]);
        expect(resolveOAuthProvider('google')).toBeUndefined();
        expect(resolveOAuthProvider('github')).toBeUndefined();
        expect(resolveOAuthProvider('fake')).toBeUndefined();
    });

    it('lists google only once both its client id and secret are set', () => {
        setEnvironment({ NODE_OAUTH_GOOGLE_CLIENT_ID: 'client-id' });
        expect(enabledProviders()).not.toContain('google');

        setEnvironment({ NODE_OAUTH_GOOGLE_CLIENT_SECRET: 'client-secret' });
        expect(enabledProviders()).toContain('google');
        expect(resolveOAuthProvider('google')?.name).toBe('google');
    });

    it('lists github independently of google', () => {
        setEnvironment({ NODE_OAUTH_GITHUB_CLIENT_ID: 'client-id' });
        setEnvironment({ NODE_OAUTH_GITHUB_CLIENT_SECRET: 'client-secret' });

        expect(enabledProviders()).toEqual(['github']);
    });

    it('lists fake once something registers it, with no credentials of its own', () => {
        /**
         * Production seeds no `fake` entry at all — only the development doubles
         * (`scenarios/support/development-doubles.ts`) calls `registerOAuthProvider('fake', ...)`,
         * which this reproduces directly.
         */
        expect(enabledProviders()).not.toContain('fake');

        registerOAuthProvider('fake', () => fakeOAuthProvider);
        expect(enabledProviders()).toContain('fake');
        expect(resolveOAuthProvider('fake')?.name).toBe('fake');
    });

    it('resolves an unrecognised name to undefined rather than throwing', () => {
        expect(resolveOAuthProvider('facebook')).toBeUndefined();
    });
});

describe('fakeOAuthProvider', () => {
    it('sends the browser straight to the callback, code, challenge and state carried along', () => {
        const url = fakeOAuthProvider.authorizeUrl(
            'the-state',
            'https://api.test/callback',
            'the-challenge'
        );

        expect(url).toBe(
            `https://api.test/callback?code=${FAKE_OAUTH_CODE}.the-challenge&state=the-state`
        );
    });

    it('resolves a genuine round trip to a deterministic, already-verified identity', async () => {
        const verifier = generateCodeVerifier();
        const url = fakeOAuthProvider.authorizeUrl(
            'the-state',
            'https://api.test/callback',
            codeChallengeOf(verifier)
        );
        const code = new URL(url).searchParams.get('code')!;

        const identity = await fakeOAuthProvider.exchangeCode(callbackWith(code), {
            state: 'the-state',
            codeVerifier: verifier
        });

        expect(identity.emailVerified).toBe(true);
        expect(identity.providerId).toBeTruthy();
        expect(identity.email).toBeTruthy();
    });

    it('refuses any other code — no network call ever makes one up', async () => {
        await expect(
            fakeOAuthProvider.exchangeCode(callbackWith('not-the-fixed-code.some-challenge'), {
                state: 'the-state',
                codeVerifier: 'irrelevant'
            })
        ).rejects.toThrow(/unrecognised code/);
    });

    it("refuses a verifier that doesn't hash to the challenge it was handed", async () => {
        const url = fakeOAuthProvider.authorizeUrl(
            'the-state',
            'https://api.test/callback',
            codeChallengeOf(generateCodeVerifier())
        );
        const code = new URL(url).searchParams.get('code')!;

        await expect(
            fakeOAuthProvider.exchangeCode(callbackWith(code), {
                state: 'the-state',
                // A DIFFERENT verifier than the one behind the challenge.
                codeVerifier: generateCodeVerifier()
            })
        ).rejects.toThrow(/PKCE verifier/);
    });
});
