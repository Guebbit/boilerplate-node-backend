/**
 * @module
 * The staff door: an administrator lists everyone's tokens with their owners and revokes one, and
 * the owner is mailed who did it. A moderator, who holds no staff rule here, gets 403 on both, after
 * a passing call to their own list with the same session.
 */

import { api, authenticateAsRole } from '@tests/http';
import { setupTestDb } from '@tests/setup-test-db';
import { accessService, DEPLOYMENT_TENANT_SLUG } from '@modules/access';
import { personalTokenModel } from '../../model';
import { personalTokenFor, personalTokensModule } from '../factories';

/** Every mail the app queued, newest last (named `mock*` for `jest.mock`'s hoisting). */
const mockOutbox: { to?: string; template: string; data: Record<string, unknown> }[] = [];

jest.mock('@infrastructure/adapters/mailer', () => ({
    ...jest.requireActual<typeof import('@infrastructure/adapters/mailer')>(
        '@infrastructure/adapters/mailer'
    ),
    enqueueEmail: jest.fn(
        (envelope: { to?: string }, template: string, data: Record<string, unknown> = {}) => {
            mockOutbox.push({ to: envelope.to, template, data });
            return Promise.resolve();
        }
    )
}));

setupTestDb();

/** When the stored token was revoked, if it was. */
const revokedAtOf = (id: string) => personalTokenModel.findById(id).then((row) => row?.revokedAt);

personalTokensModule.onRegistered?.();

beforeEach(async () => {
    await accessService.ensureTenant(DEPLOYMENT_TENANT_SLUG, 'Personal tokens test site');
    mockOutbox.length = 0;
});

describe('the staff list and revoke', () => {
    it('lets an administrator list everyone’s tokens with the owner, and revoke one: the owner is mailed who did it', async () => {
        const admin = await authenticateAsRole('admin');
        const owner = await authenticateAsRole('manager');
        const theirs = await personalTokenFor(owner.user.id, ['read:Note']);
        const mine = await personalTokenFor(admin.user.id, ['read:Note']);
        const ownList = await api()
            .get('/account/personal-tokens')
            .set('Authorization', owner.bearer);
        expect(ownList.status).toBe(200);

        const list = await api().get('/personal-tokens').set('Authorization', admin.bearer);
        const revoked = await api()
            .delete(`/personal-tokens/${theirs.id}`)
            .set('Authorization', admin.bearer);
        const ownRevoked = await api()
            .delete(`/personal-tokens/${mine.id}`)
            .set('Authorization', admin.bearer);

        expect(list.status).toBe(200);
        const row = list.body.items.find((item: { id: string }) => item.id === theirs.id);
        expect(row.owner).toEqual({ id: owner.user.id, username: owner.user.username });
        expect(revoked.status).toBe(204);
        expect(ownRevoked.status).toBe(204);
        expect(await revokedAtOf(theirs.id)).toBeDefined();
        const mails = mockOutbox.filter(
            (mail) => mail.template === 'personal-tokens.revoked-by-staff'
        );
        // The administrator revoking their own token is told nothing; the owner is told who.
        expect(mails.map((mail) => mail.to)).toEqual([owner.user.email]);
        expect(String(mails[0]?.data.body)).toContain(admin.user.username);
    });

    it('answers a moderator 403 on the list and on the revoke', async () => {
        const moderator = await authenticateAsRole('moderator');
        const owner = await authenticateAsRole('manager');
        const theirs = await personalTokenFor(owner.user.id, ['read:Note']);
        const ownList = await api()
            .get('/account/personal-tokens')
            .set('Authorization', moderator.bearer);
        expect(ownList.status).toBe(200);

        const list = await api().get('/personal-tokens').set('Authorization', moderator.bearer);
        const revoke = await api()
            .delete(`/personal-tokens/${theirs.id}`)
            .set('Authorization', moderator.bearer);

        expect(list.status).toBe(403);
        expect(revoke.status).toBe(403);
        expect(await revokedAtOf(theirs.id)).toBeUndefined();
    });
});
