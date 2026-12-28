/**
 * @module
 * How long the two links of an email change live: the confirmation link on the new address, and the
 * undo link on the old one. The lifetimes are what the account page and the mail promise, so they
 * are pinned against literal durations, not the constants the code reads.
 */

import { api, authenticateAs, loginBearer } from '@tests/http';
import { createUser } from '@modules/users/tests/factories';
import { freezeDate } from '@tests/clock';
import { setupTestDb } from '@tests/setup-test-db';
import { setEnvironment } from '@tests/environment';
import { tokenRowsOf } from '../factories';

setupTestDb();

beforeEach(() => {
    setEnvironment({ NODE_MAIL_TRANSPORT: 'outbox' });
});

afterEach(() => jest.useRealTimers());

/** One hour, in milliseconds. */
const HOUR_MS = 60 * 60 * 1000;

/** When each link of an account was mailed to work to, by token type. */
const linkEnds = (userId: string) =>
    tokenRowsOf(userId).then((rows) =>
        Object.fromEntries(rows.map((row) => [row.type, row.expiresAt]))
    );

describe('an email change request', () => {
    it('issues a confirmation link good for 24 hours and an undo link good for 7 days', async () => {
        const { user, bearer } = await authenticateAs('user');

        const response = await api()
            .post('/account/email-change')
            .set('Authorization', bearer)
            .send({ email: 'new@example.com' });

        expect(response.status).toBe(200);
        const rows = await tokenRowsOf(user.id);
        const lifetimeOf = (type: string): number | undefined => {
            const row = rows.find((candidate) => candidate.type === type);
            return row && row.expiresAt.getTime() - row.sentAt.getTime();
        };
        expect(lifetimeOf('email-change')).toBe(24 * HOUR_MS);
        expect(lifetimeOf('email-change-undo')).toBe(7 * 24 * HOUR_MS);
    });

    it('gives an unconfirmed account a link that works past its erasure date', async () => {
        freezeDate(new Date('2030-01-01T00:00:00Z'));
        const user = await createUser({
            email: 'unproven@example.com',
            unverifiedDueAt: new Date('2030-01-06T00:00:00Z')
        });
        const bearer = await loginBearer(user.email);

        const response = await api()
            .post('/account/email-change')
            .set('Authorization', bearer)
            .send({ email: 'corrected@example.com' });

        expect(response.status).toBe(200);
        // Locked on 6 January, erased 30 days later, and 7 more in case the job stood still.
        const ends = await linkEnds(user.id);
        expect(ends['email-change']).toEqual(new Date('2030-02-12T00:00:00Z'));
    });
});
