/**
 * @module
 * A whole federated sign-in against stubbed provider servers, for a suite whose question is which
 * account a Google or GitHub identity gets into. Nothing leaves the process: `fetch` is replaced
 * for the token and profile calls the two providers make.
 */

import { SignJWT, generateKeyPair } from 'jose';
import { api } from '@tests/http';
import { cookieHeader } from '@tests/cookies';

/** The client id the stubbed Google ID token is made for. */
const GOOGLE_CLIENT_ID = 'stub-google-client';

/** The `providerId` the stubbed Google server vouches for. */
export const STUB_GOOGLE_ID = 'stub-google-subject';

/** The `providerId` the stubbed GitHub server vouches for. */
export const STUB_GITHUB_ID = '4242';

/** What `setEnvironment` needs for both providers to be offered. */
export const OAUTH_ENVIRONMENT = {
    NODE_URL: 'https://api.example/',
    NODE_FRONTEND_URL: 'https://app.example',
    NODE_OAUTH_GOOGLE_CLIENT_ID: GOOGLE_CLIENT_ID,
    NODE_OAUTH_GOOGLE_CLIENT_SECRET: 'stub-google-secret',
    NODE_OAUTH_GITHUB_CLIENT_ID: 'stub-github-client',
    NODE_OAUTH_GITHUB_CLIENT_SECRET: 'stub-github-secret'
};

/** A signed Google ID token for one address; a throwaway key, only its shape is read. */
const googleIdToken = (email: string): Promise<string> =>
    generateKeyPair('RS256').then(({ privateKey }) =>
        new SignJWT({
            iss: 'https://accounts.google.com',
            aud: GOOGLE_CLIENT_ID,
            sub: STUB_GOOGLE_ID,
            email,
            email_verified: true
        })
            .setProtectedHeader({ alg: 'RS256' })
            .setIssuedAt()
            .setExpirationTime('1h')
            .sign(privateKey)
    );

/** Stubs both providers' servers so each vouches for `email`. */
const mockProviders = async (email: string): Promise<void> => {
    const idToken = await googleIdToken(email);
    jest.spyOn(globalThis, 'fetch').mockImplementation((input) => {
        const url = String(input instanceof Request ? input.url : input);
        if (url.startsWith('https://oauth2.googleapis.com/token'))
            return Promise.resolve(
                Response.json({ access_token: 'g', token_type: 'Bearer', id_token: idToken })
            );
        if (url.startsWith('https://github.com/login/oauth/access_token'))
            return Promise.resolve(Response.json({ access_token: 'h', token_type: 'bearer' }));
        if (url.startsWith('https://api.github.com/user/emails'))
            return Promise.resolve(Response.json([{ email, primary: true, verified: true }]));
        if (url.startsWith('https://api.github.com/user'))
            return Promise.resolve(
                Response.json({ id: Number(STUB_GITHUB_ID), login: 'new', name: 'New' })
            );
        return Promise.reject(new Error(`unexpected fetch: ${url}`));
    });
};

/**
 * Sign in with a provider that vouches for `email`, start to callback.
 *
 * @param provider - which one
 * @param email - the address it vouches for
 * @returns where the callback sent the browser
 */
export const federatedSignIn = async (
    provider: 'google' | 'github',
    email: string
): Promise<string | undefined> => {
    await mockProviders(email);
    const started = await api().get(`/account/oauth/${provider}`);
    const state = new URL(started.headers.location).searchParams.get('state') ?? '';
    const issuer =
        provider === 'google' ? 'https://accounts.google.com' : 'https://github.com/login/oauth';
    const response = await api()
        .get(
            `/account/oauth/${provider}/callback?code=a-code&state=${state}&iss=${encodeURIComponent(issuer)}`
        )
        .set('Cookie', cookieHeader(started, '__Host-oauth_state', '__Host-oauth_verifier'));
    return response.headers.location;
};
