/**
 * @module
 * A password change that lands while a token is being made, through `POST /account/personal-tokens`:
 * the session that asked is older than the change by over a second, the epoch moves inside the
 * insert (after `getAuth` let the request in), and no working token comes out. The route hands the
 * service the session's own `auth_time`: a controller that passed "now" would let the token live.
 */

import { api, loginBearer } from '@tests/http';
import { setupTestDb } from '@tests/setup-test-db';
import { createUser, userRepository } from '@modules/users/tests/factories';
import { DAY_MS } from '@domain-primitives/time';
import { personalTokenRepository } from '../../repository';
import { personalTokenModel } from '../../model';
import { personalTokensModule } from '../factories';

setupTestDb();

personalTokensModule.onRegistered?.();

/** Longer than the claim's one-second resolution, so the epoch lands in a later whole second. */
const PAST_THE_SECOND_MS = 1100;

/** The request a person's script-maker sends. */
const body = () => ({
    name: 'raced',
    permissions: ['read:Account'],
    expiresAt: new Date(Date.now() + 7 * DAY_MS).toISOString()
});

afterEach(() => {
    jest.restoreAllMocks();
});

describe('POST /account/personal-tokens while the password changes', () => {
    it('answers 401 and stores no row when the epoch moves inside the insert', async () => {
        const user = await createUser({ verifiedAt: new Date() });
        const bearer = await loginBearer(user.email);
        await new Promise((resolve) => {
            setTimeout(resolve, PAST_THE_SECOND_MS);
        });
        const realCreate = personalTokenRepository.create;
        jest.spyOn(personalTokenRepository, 'create').mockImplementationOnce((...args) =>
            userRepository.bumpSessionEpoch(user.id, new Date()).then(() => realCreate(...args))
        );

        const response = await api()
            .post('/account/personal-tokens')
            .set('Authorization', bearer)
            .send(body());

        expect(response.status).toBe(401);
        expect(response.body).not.toHaveProperty('secret');
        expect(await personalTokenModel.countDocuments()).toBe(0);
    });

    it('makes the token when no change lands, and never puts the session’s login moment on the wire', async () => {
        const user = await createUser({ verifiedAt: new Date() });
        const bearer = await loginBearer(user.email);

        const created = await api()
            .post('/account/personal-tokens')
            .set('Authorization', bearer)
            .send(body());
        const listed = await api().get('/account/personal-tokens').set('Authorization', bearer);

        expect(created.status).toBe(201);
        expect(JSON.stringify(created.body)).not.toContain('sessionAuthTime');
        expect(JSON.stringify(listed.body)).not.toContain('sessionAuthTime');
        expect(await personalTokenModel.countDocuments({ sessionAuthTime: { $gt: 0 } })).toBe(1);
    });
});
