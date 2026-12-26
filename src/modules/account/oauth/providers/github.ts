/**
 * @module
 * GitHub OAuth — plain OAuth2, no ID token. The identity needs two calls after the code exchange:
 * `/user` for the profile, `/user/emails` because a primary email can be marked private and then
 * never appears on `/user` at all.
 */

import type * as client from 'openid-client';
import { z } from 'zod';
import { readCappedJson, DEFAULT_BODY_CAP_BYTES } from '@infrastructure/http/read-capped-body';
import { OAUTH_FETCH_TIMEOUT_MS } from '../config';
import type { OAuthIdentity, OAuthProvider } from './port';
import { authorizationUrlFor, configurationFor, redeemCode } from './client';

/** This registry's key — lands on `OAuthAccount.provider`. */
const PROVIDER_NAME = 'github';

/**
 * GitHub's OAuth endpoints, written down rather than discovered. GitHub is plain OAuth 2.0: no
 * key set, and no ID token is ever expected.
 * `issuer` and `authorization_response_iss_parameter_supported` are what GitHub publishes: the
 * library REQUIRES that `iss` on the callback and compares it exactly (RFC 9207).
 * https://github.com/.well-known/oauth-authorization-server/login/oauth
 * https://docs.github.com/en/apps/oauth-apps/building-oauth-apps/authorizing-oauth-apps
 */
const SERVER: client.ServerMetadata = {
    issuer: 'https://github.com/login/oauth',
    authorization_endpoint: 'https://github.com/login/oauth/authorize',
    token_endpoint: 'https://github.com/login/oauth/access_token',
    authorization_response_iss_parameter_supported: true
};

/**
 * The profile fields this app reads off `GET /user`. `name` and `avatar_url` are only cosmetic:
 * nullable in GitHub's documented answer, and a missing one must not refuse the login.
 * https://docs.github.com/en/rest/users/users#get-the-authenticated-user
 */
const githubUserSchema = z.object({
    id: z.number(),
    login: z.string(),
    name: z.string().nullish(),
    avatar_url: z.string().nullish()
});

/** `GET /user/emails`: every address on the account, checked before the primary is picked. */
const githubEmailsSchema = z.array(
    z.object({ email: z.string(), primary: z.boolean(), verified: z.boolean() })
);

/**
 * GitHub's REST API: a bearer call, versioned by the `Accept` header rather than a URL segment.
 * https://docs.github.com/en/rest/using-the-rest-api/getting-started-with-the-rest-api
 */
const githubApiGet = (path: string, accessToken: string): Promise<unknown> =>
    fetch(`https://api.github.com${path}`, {
        headers: {
            Authorization: `Bearer ${accessToken}`,
            Accept: 'application/vnd.github+json'
        },
        // Node: abort rather than hold an OAuth callback open on a slow/hung GitHub.
        signal: AbortSignal.timeout(OAUTH_FETCH_TIMEOUT_MS),
        // fetch: a redirect is an error, not something to follow to a host nobody chose.
        redirect: 'error'
    }).then((response) => {
        if (!response.ok) throw new Error(`GitHub API ${path} failed: ${response.status}`);
        return readCappedJson(response, DEFAULT_BODY_CAP_BYTES);
    });

/**
 * What this app reads off the two checked profile calls. Checked, not cast: a malformed or
 * future-shaped `/user` answer would otherwise pass `String(undefined)` through as the literal
 * providerId `"undefined"`, colliding every affected account onto one identity row.
 *
 * @param user - the `/user` answer
 * @param emails - the `/user/emails` answer
 * @throws {Error} when no email is marked primary
 */
const identityOf = (
    user: z.infer<typeof githubUserSchema>,
    emails: z.infer<typeof githubEmailsSchema>
): OAuthIdentity => {
    /**
     * The primary is the one address that identifies the account; a non-primary verified
     * address is not the same claim — see the port's `emailVerified` doc.
     */
    const primary = emails.find((entry) => entry.primary);
    if (!primary) throw new Error('GitHub token exchange: no primary email visible');

    return {
        providerId: String(user.id),
        email: primary.email,
        emailVerified: primary.verified,
        name: user.name ?? user.login,
        imageUrl: user.avatar_url ?? undefined
    };
};

/**
 * GitHub behind the OAuth port. Its identity comes from two calls, not one token: GitHub's
 * `/user` omits a private address, so `/user/emails` supplies the verified primary. The code
 * exchange itself is the library's, which also refuses GitHub's habit of answering a failed
 * exchange with HTTP 200 and an `error` body.
 */
export const githubOAuthProvider: OAuthProvider = {
    name: PROVIDER_NAME,

    /**
     * https://docs.github.com/en/apps/oauth-apps/building-oauth-apps/authorizing-oauth-apps
     * PKCE (RFC 7636), supported by GitHub since July 2025.
     * https://github.blog/changelog/2025-07-14-pkce-support-for-oauth-and-github-app-authentication/
     */
    authorizeUrl: (state, redirectUri, codeChallenge) =>
        authorizationUrlFor(configurationFor(PROVIDER_NAME, SERVER), {
            redirectUri,
            scope: 'read:user user:email',
            state,
            codeChallenge
        }),

    exchangeCode: (callbackUrl, expected) =>
        redeemCode(configurationFor(PROVIDER_NAME, SERVER), callbackUrl, expected)
            .then(({ access_token: accessToken }) =>
                // Zod `parse`: throws a ZodError naming the failing path on any other shape.
                // https://zod.dev/api
                Promise.all([
                    githubApiGet('/user', accessToken).then((body) => githubUserSchema.parse(body)),
                    githubApiGet('/user/emails', accessToken).then((body) =>
                        githubEmailsSchema.parse(body)
                    )
                ])
            )
            .then(([user, emails]) => identityOf(user, emails))
};
