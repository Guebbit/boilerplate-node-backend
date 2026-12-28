/**
 * @module
 * The secret reading's route table. `read:WebhookSecret` is `credential: false` and the reading
 * hands back a live signing secret: a session only, the permission, then a sign-in that included a
 * code and is fresh. Never `isAuthOrCredential`.
 */
import { routeSignatures, guardsOn } from '@tests/routes';

jest.mock('@infrastructure/http/middlewares/cache', () =>
    jest.requireActual<typeof import('@tests/routes')>('@tests/routes').cacheMock()
);
jest.mock('@kernel/middlewares/authorizations', () =>
    jest.requireActual<typeof import('@tests/routes')>('@tests/routes').authGuardsMock()
);

import { router } from '@modules/webhooks/secret-routes';

/** The one endpoint of the secret reading. */
const READING = 'GET /subscriptions/:id/secrets/:secretId';

describe('secret reading routes', () => {
    it('mounts exactly the reading', () => {
        expect(routeSignatures(router)).toEqual([READING]);
    });

    it('asks a session, no storing, the permission, then a fresh sign-in, in that order', () => {
        const guards = guardsOn(router, READING);

        expect(guards).not.toContain('isAuthOrCredential');
        const order = [
            'getAuth',
            'isAuth',
            'noStore',
            'requirePermissionGuard',
            'requireFreshAuth(critical)'
        ].map((guard) => guards.indexOf(guard));
        expect(order.every((index) => index >= 0)).toBe(true);
        expect(order).toEqual(order.toSorted((a, b) => a - b));
    });
});
