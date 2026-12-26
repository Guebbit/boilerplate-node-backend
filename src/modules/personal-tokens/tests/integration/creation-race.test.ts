/**
 * @module
 * A token made while something else lands, through `POST /account/personal-tokens`. A token carries
 * the session epoch of the session that asked, so neither of these leaves a working one:
 *
 * - the epoch moves inside the insert, after `getAuth` let the request in;
 * - the change that moves it is stamped and not yet committed when the person signs in and asks,
 *   for each cause and in both session modes.
 *
 * And a request that passed the first count is refused when another took the last place.
 *
 * @see docs/modules/personal-tokens.md#the-token
 */

import { api, loginBearer } from '@tests/http';
import { setupTestDb } from '@tests/setup-test-db';
import { setEnvironment } from '@tests/environment';
import { gated } from '@tests/gate';
import { settleOutboxNudges } from '@kernel/outbox';
import {
    fireEndingRoute,
    FRONTEND_ORIGIN,
    SESSION_MODES,
    signInAs
} from '@modules/account/tests/factories';
import { createUser, userRepository } from '@modules/users/tests/factories';
import { DAY_MS } from '@domain-primitives/time';
import { personalTokenRepository } from '../../repository';
import { personalTokenModel } from '../../model';
import { fillLiveTokens, personalTokensModule } from '../factories';

setupTestDb();

personalTokensModule.onRegistered?.();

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

    it('makes the token when no change lands, and never puts the session’s epoch on the wire', async () => {
        const user = await createUser({ verifiedAt: new Date() });
        const bearer = await loginBearer(user.email);

        const created = await api()
            .post('/account/personal-tokens')
            .set('Authorization', bearer)
            .send(body());
        const listed = await api().get('/account/personal-tokens').set('Authorization', bearer);

        expect(created.status).toBe(201);
        expect(JSON.stringify(created.body)).not.toContain('sessionEpoch');
        expect(JSON.stringify(listed.body)).not.toContain('sessionEpoch');
        expect(await personalTokenModel.countDocuments({ sessionEpoch: 0 })).toBe(1);
    });
});

describe('POST /account/personal-tokens at the limit', () => {
    it('refuses a request stored after another took the last place, and keeps fifty', async () => {
        const user = await createUser({ verifiedAt: new Date() });
        const bearer = await loginBearer(user.email);
        await fillLiveTokens(user.id, 49);
        const hold = gated();
        const insert = personalTokenRepository.create;
        jest.spyOn(personalTokenRepository, 'create').mockImplementationOnce(hold.before(insert));
        const ask = () =>
            api()
                .post('/account/personal-tokens')
                .set('Authorization', bearer)
                .send(body())
                .then((response) => response);

        const arriving = ask();
        await hold.reached;
        const winner = await ask();
        hold.release();
        const late = await arriving;

        expect(winner.status).toBe(201);
        expect(late.status).toBe(409);
        expect(late.body.errors).toEqual([
            expect.objectContaining({ code: 'PERSONAL_TOKEN_LIMIT_REACHED' })
        ]);
        expect(late.body).not.toHaveProperty('secret');
        expect(await personalTokenRepository.countLiveByOwner(user.id)).toBe(50);
    });
});

/** Whether a token still opens a route. */
const works = (secret: string): Promise<boolean> =>
    api()
        .get('/locales')
        .set('Authorization', `Bearer ${secret}`)
        .then((response) => response.status === 200);

describe.each(SESSION_MODES)('a token made in the gap of an ending change, in %s mode', (mode) => {
    beforeEach(() => {
        setEnvironment({
            NODE_SESSION_MODE: mode,
            NODE_CORS_ORIGIN: FRONTEND_ORIGIN,
            NODE_MAIL_TRANSPORT: 'outbox'
        });
    });

    it.each(['password-change', 'password-reset', 'logout-all', 'email-change-undo'] as const)(
        'does not work once a %s has committed',
        async (cause) => {
            const user = await createUser({ verifiedAt: new Date() }, 'customer');
            const owner = await signInAs(user.email, mode);
            // The epoch is stored inside the transaction, and the change commits after: a login
            // that reads the old state in between proves itself under the old epoch.
            const hold = gated();
            const bump = userRepository.bumpSessionEpoch.bind(userRepository);
            jest.spyOn(userRepository, 'bumpSessionEpoch').mockImplementationOnce(hold.after(bump));
            const acting = fireEndingRoute(cause, {
                id: user.id,
                email: user.email,
                headers: owner.headers
            });
            await hold.reached;

            const late = await signInAs(user.email, mode);
            const made = await api()
                .post('/account/personal-tokens')
                .set('Origin', FRONTEND_ORIGIN)
                .set(late.headers)
                .send({ ...body(), permissions: ['read:Locale'] });
            hold.release();
            const acted = await acting;
            await settleOutboxNudges();

            expect(acted).toBeLessThan(300);
            expect(made.status).toBe(201);
            expect(await works(made.body.secret as string)).toBe(false);
        }
    );
});
