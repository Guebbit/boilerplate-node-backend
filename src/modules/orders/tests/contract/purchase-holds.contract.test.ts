/**
 * @module
 * The purchase-hold doors over HTTP, against the contract: the staff list, place and lift, and the
 * one thing a buyer sees of it — `purchaseHold` on `GET /account` and on the sign-in answer, which
 * `orders` adds through the account socket without `account` knowing it.
 */

import '@tests/contract';
import { api, authenticateAs, authenticateAsRole, loginCompleting } from '@tests/http';
import { setupTestDb } from '@tests/setup-test-db';
import { createUser, PLAIN_PASSWORD } from '@modules/users/tests/factories';
import { purchaseHoldRepository } from '../../repository';
import { createPurchaseHold } from '../factories';

setupTestDb();

/** One day, in milliseconds. */
const DAY = 24 * 60 * 60 * 1000;

describe('POST /purchase-holds/{userId}/place and /lift', () => {
    it('shows the buyer the hold on /account and on the sign-in answer, and hides who set it', async () => {
        const { bearer } = await authenticateAs('admin');
        const buyer = await createUser({ email: 'held@owner.test', username: 'held' }, 'customer');
        const until = new Date(Date.now() + 3 * DAY);

        const placed = await api()
            .post(`/purchase-holds/${buyer.id}/place`)
            .set('Authorization', bearer)
            .send({ until: until.toISOString(), note: 'Please write to us.' });

        expect(placed.status).toBe(200);
        expect(placed.body).toMatchObject({
            userId: buyer.id,
            email: 'held@owner.test',
            hold: { reason: 'staff', note: 'Please write to us.', until: until.toISOString() }
        });
        const signIn = await loginCompleting('held@owner.test', PLAIN_PASSWORD, {
            transport: 'bearer'
        });
        expect(signIn.body.account.purchaseHold).toMatchObject({ reason: 'staff' });
        expect(JSON.stringify(signIn.body.account)).not.toContain('setBy');
        const token = `Bearer ${String(signIn.body.token ?? signIn.body.sessionToken)}`;
        const account = await api().get('/account').set('Authorization', token);
        expect(account.body.purchaseHold).toMatchObject({
            reason: 'staff',
            note: 'Please write to us.'
        });
    });

    it('takes the hold off the account answer once staff lift it', async () => {
        const { bearer } = await authenticateAs('admin');
        const buyer = await createUser({ email: 'lifted@owner.test', username: 'lifted' });
        await createPurchaseHold(buyer.id, {
            until: new Date(Date.now() + DAY),
            reason: 'staff',
            setAt: new Date()
        });

        const lifted = await api()
            .post(`/purchase-holds/${buyer.id}/lift`)
            .set('Authorization', bearer);

        expect(lifted.status).toBe(200);
        expect(lifted.body).not.toHaveProperty('hold');
        const signIn = await loginCompleting('lifted@owner.test', PLAIN_PASSWORD, {
            transport: 'bearer'
        });
        expect(signIn.body.account).not.toHaveProperty('purchaseHold');
    });

    it('answers 409 ORDER_PURCHASE_HOLD_NOT_SET for an account with nothing to lift', async () => {
        const { bearer } = await authenticateAs('admin');
        const buyer = await createUser();

        const response = await api()
            .post(`/purchase-holds/${buyer.id}/lift`)
            .set('Authorization', bearer);

        expect(response.status).toBe(409);
        expect(response.body.errors[0].code).toBe('ORDER_PURCHASE_HOLD_NOT_SET');
    });

    it('answers 409 ORDER_PURCHASE_HOLD_ALREADY_SET for the identical repeat', async () => {
        const { bearer } = await authenticateAs('admin');
        const buyer = await createUser();
        const body = { until: new Date(Date.now() + DAY).toISOString() };

        await api()
            .post(`/purchase-holds/${buyer.id}/place`)
            .set('Authorization', bearer)
            .send(body);
        const repeat = await api()
            .post(`/purchase-holds/${buyer.id}/place`)
            .set('Authorization', bearer)
            .send(body);

        expect(repeat.status).toBe(409);
        expect(repeat.body.errors[0].code).toBe('ORDER_PURCHASE_HOLD_ALREADY_SET');
    });

    it('answers 404 for an id that names no account', async () => {
        const { bearer } = await authenticateAs('admin');

        const response = await api()
            .post('/purchase-holds/000000000000000000000000/lift')
            .set('Authorization', bearer);

        expect(response.status).toBe(404);
    });
});

describe('GET /purchase-holds', () => {
    it('lists the flagged accounts with their identity when review is asked', async () => {
        const { bearer } = await authenticateAs('admin');
        const flagged = await createUser({ email: 'flagged@owner.test', username: 'flagged' });
        await createPurchaseHold(flagged.id, { flaggedAt: new Date() });
        await createUser({ email: 'plain@owner.test', username: 'plain' });

        const response = await api()
            .get('/purchase-holds?review=true')
            .set('Authorization', bearer);

        expect(response.status).toBe(200);
        expect(response.body.items).toEqual([
            expect.objectContaining({ userId: flagged.id, email: 'flagged@owner.test' })
        ]);
        expect(response.body.meta.totalItems).toBe(1);
    });

    it('refuses review=false: there is no list of what is not flagged', async () => {
        const { bearer } = await authenticateAs('admin');

        const response = await api()
            .get('/purchase-holds?review=false')
            .set('Authorization', bearer);

        expect(response.status).toBe(422);
    });
});

describe('who may use the purchase-hold doors', () => {
    it('lets the support desk read the list, and refuses it both writes', async () => {
        const { bearer } = await authenticateAsRole('support');
        const buyer = await createUser({ email: 'target@owner.test', username: 'target' });

        const list = await api().get('/purchase-holds?review=true').set('Authorization', bearer);
        const place = await api()
            .post(`/purchase-holds/${buyer.id}/place`)
            .set('Authorization', bearer)
            .send({ until: new Date(Date.now() + DAY).toISOString() });
        const lift = await api()
            .post(`/purchase-holds/${buyer.id}/lift`)
            .set('Authorization', bearer);

        expect(list.status).toBe(200);
        expect(place.status).toBe(403);
        expect(lift.status).toBe(403);
    });

    it('lets the moderator place a hold', async () => {
        const { bearer } = await authenticateAsRole('moderator');
        const buyer = await createUser({ email: 'target@owner.test', username: 'target' });

        const place = await api()
            .post(`/purchase-holds/${buyer.id}/place`)
            .set('Authorization', bearer)
            .send({ until: new Date(Date.now() + DAY).toISOString() });

        expect(place.status).toBe(200);
    });

    it.each([
        ['as stored', (id: string) => id, false],
        ['typed in capitals', (id: string) => id.toUpperCase(), true]
    ])(
        'refuses a moderator both writes on an administrator whose id is %s',
        async (_name, spell, differs) => {
            const { bearer } = await authenticateAsRole('moderator');
            const admin = await createUser(
                { email: 'admin@owner.test', username: 'owner' },
                'admin'
            );
            await createPurchaseHold(admin.id, {
                until: new Date(Date.now() + 5 * DAY),
                reason: 'staff',
                setAt: new Date()
            });
            const before = await purchaseHoldRepository.findByUserId(admin.id);
            // A letterless id would pass untouched and prove nothing.
            expect(spell(admin.id) !== admin.id).toBe(differs);

            const place = await api()
                .post(`/purchase-holds/${spell(admin.id)}/place`)
                .set('Authorization', bearer)
                .send({ until: new Date(Date.now() + 9 * DAY).toISOString() });
            const lift = await api()
                .post(`/purchase-holds/${spell(admin.id)}/lift`)
                .set('Authorization', bearer);

            expect([place.status, lift.status]).toEqual([403, 403]);
            expect([place.body.errors[0].code, lift.body.errors[0].code]).toEqual([
                'ROLE_MANAGEMENT_REQUIRED',
                'ROLE_MANAGEMENT_REQUIRED'
            ]);
            expect(await purchaseHoldRepository.findByUserId(admin.id)).toEqual(before);
        }
    );
});
