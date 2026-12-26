/**
 * @module
 * A token never reaches account security, keys or tokens: a manager's token answers 200 on the
 * webhooks list first, and then, sent with a LIVE session cookie beside it, is refused on each
 * `/account` route outside the Account group and on each token and key route: 401, no `Set-Cookie`,
 * and the stored user and session rows unchanged. The token wins over the cookie: it is never
 * demoted to the session behind it.
 *
 * The routes are written out here, not read from a router, so a route that loses its `isAuth`
 * changes this list on purpose.
 */

import { api } from '@tests/http';
import { setupTestDb } from '@tests/setup-test-db';
import { setEnvironment } from '@tests/environment';
import { armAuthenticator } from '@tests/authenticator';
import { cookieHeader } from '@tests/cookies';
import { loginCompleting } from '@tests/http';
import { createUser, userRepository, PLAIN_PASSWORD } from '@modules/users/tests/factories';
import { sessionRowsOf } from '@modules/account/tests/factories';
import { personalTokenFor, personalTokensModule } from '../factories';

setupTestDb();

/** The stored account, as one string a case can compare before and after. */
const storedUserOf = (id: string) =>
    userRepository.findById(id).then((user) => JSON.stringify(user?.toJSON()));

personalTokensModule.onRegistered?.();

/** `[method, path, takes a JSON body]` of every `/account` route a token may not reach: security, money and the browser-only doors. */
const ACCOUNT_ROUTES_CLOSED_TO_TOKENS = [
    ['post', '/account/email-change', true],
    ['delete', '/account', false],
    ['post', '/account/password', true],
    ['get', '/account/reauth', true],
    ['post', '/account/reauth', true],
    ['post', '/account/reauth/methods/totp/send', false],
    ['delete', '/account/sessions', false],
    ['post', '/account/sessions/current/touch', false],
    ['delete', '/account/sessions/507f1f77bcf86cd799439011', false],
    ['post', '/account/export', false],
    ['get', '/account/export/file', true],
    ['get', '/account/2fa', true],
    ['post', '/account/2fa/disable', true],
    ['post', '/account/2fa/methods/totp/setup', true],
    ['post', '/account/2fa/methods/totp/send', false],
    ['post', '/account/2fa/methods/totp/confirm', true],
    ['post', '/account/2fa/methods/totp/remove', true],
    ['post', '/account/2fa/backup-codes', true],
    ['get', '/account/oauth/links', true],
    ['post', '/account/oauth/links/google', false],
    ['delete', '/account/oauth/links/google', false]
] as const;

/** `[method, path, takes a JSON body]` of every token and key route: a credential never makes or revokes a credential. */
const CREDENTIAL_ROUTES = [
    ['get', '/account/personal-tokens', true],
    ['get', '/account/personal-tokens/options', true],
    ['get', '/account/personal-tokens/507f1f77bcf86cd799439011', true],
    ['post', '/account/personal-tokens', true],
    ['delete', '/account/personal-tokens/507f1f77bcf86cd799439011', false],
    ['get', '/personal-tokens', true],
    ['delete', '/personal-tokens/507f1f77bcf86cd799439011', false],
    ['get', '/api-keys', true],
    ['get', '/api-keys/507f1f77bcf86cd799439011', true],
    ['post', '/api-keys', true],
    ['delete', '/api-keys/507f1f77bcf86cd799439011', false]
] as const;

describe.each(['jwt', 'cookie'] as const)(
    'a personal token beside a live session in %s mode',
    (mode) => {
        beforeEach(() => {
            setEnvironment({ NODE_SESSION_MODE: mode });
        });

        it.each([...ACCOUNT_ROUTES_CLOSED_TO_TOKENS, ...CREDENTIAL_ROUTES])(
            'is refused on %s %s: 401, no cookie set, nothing stored changes',
            async (method, path, takesBody) => {
                const user = await createUser({ verifiedAt: new Date() }, 'manager');
                await armAuthenticator(user.id);
                const token = await personalTokenFor(user.id, ['read:WebhookSubscription']);
                const login = await loginCompleting(user.email, PLAIN_PASSWORD);
                const cookie = cookieHeader(login, '__Host-session');
                const passing = await api()
                    .get('/webhooks/subscriptions')
                    .set('Authorization', `Bearer ${token.secret}`)
                    .set('Cookie', cookie);
                expect(passing.status).toBe(200);
                const userBefore = await storedUserOf(user.id);
                const sessionsBefore = JSON.stringify(await sessionRowsOf(user.id));

                const request = api()
                    [method](path)
                    .set('Authorization', `Bearer ${token.secret}`)
                    .set('Cookie', cookie);
                const response = await (takesBody ? request.send({}) : request);

                expect(response.status).toBe(401);
                expect(response.headers['set-cookie']).toBeUndefined();
                expect(await storedUserOf(user.id)).toBe(userBefore);
                expect(JSON.stringify(await sessionRowsOf(user.id))).toBe(sessionsBefore);
            }
        );
    }
);
