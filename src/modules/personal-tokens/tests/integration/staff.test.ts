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
import { fillLiveTokens, personalTokenFor, personalTokensModule } from '../factories';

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

/** `filler00` and `filler01` are the holder's, the third token is someone else's. */
const twoPeople = async () => {
    const admin = await authenticateAsRole('admin');
    const holder = await authenticateAsRole('manager');
    const other = await authenticateAsRole('customer');
    await fillLiveTokens(holder.user.id, 2);
    const theirs = await personalTokenFor(other.user.id, ['read:Locale']);
    return { admin, holder, other, theirs };
};

/** The staff list, narrowed by `query`. */
const search = (bearer: string, query: Record<string, string>) =>
    api().get('/personal-tokens').query(query).set('Authorization', bearer);

/** The names of the rows a search answered, in no particular order. */
const namesOf = (body: { items: { name: string }[] }) =>
    body.items.map((row) => row.name).toSorted();

describe('the staff list filters', () => {
    it('finds the one token by its public name, with its owner, and still once revoked', async () => {
        const { admin, holder } = await twoPeople();

        const live = await search(admin.bearer, { credential: 'pat_filler00' });
        const revoked = await api()
            .delete(`/personal-tokens/${live.body.items[0]?.id as string}`)
            .set('Authorization', admin.bearer);
        const after = await search(admin.bearer, { credential: 'pat_filler00' });

        expect([live.status, revoked.status, after.status]).toEqual([200, 204, 200]);
        expect(namesOf(live.body)).toEqual(['filler 0']);
        expect(live.body.meta.totalItems).toBe(1);
        expect(live.body.items[0].owner.id).toBe(holder.user.id);
        expect(namesOf(after.body)).toEqual(['filler 0']);
        expect(after.body.items[0].status).toBe('revoked');
    });

    it.each(['pat_FILLER00', 'pat_filler0', 'pat_'])(
        'answers an empty page for %s: whole, with its own capitals, never the whole list',
        async (credential) => {
            const { admin } = await twoPeople();

            const found = await search(admin.bearer, { credential });

            expect(found.status).toBe(200);
            expect(found.body.items).toEqual([]);
        }
    );

    it('lists one person’s tokens by account id in either case, and combines with the name', async () => {
        const { admin, holder, other } = await twoPeople();

        const lower = await search(admin.bearer, { owner: holder.user.id });
        const upper = await search(admin.bearer, { owner: holder.user.id.toUpperCase() });
        const mismatch = await search(admin.bearer, {
            owner: other.user.id,
            credential: 'pat_filler00'
        });

        expect([lower.status, upper.status, mismatch.status]).toEqual([200, 200, 200]);
        expect(namesOf(lower.body)).toEqual(['filler 0', 'filler 1']);
        expect(namesOf(upper.body)).toEqual(['filler 0', 'filler 1']);
        expect(mismatch.body.items).toEqual([]);
    });

    it('refuses a whole token as the public name, so no secret is searched for', async () => {
        const { admin, theirs } = await twoPeople();

        const found = await search(admin.bearer, { credential: theirs.secret });

        expect(theirs.secret).toHaveLength(56);
        expect(found.status).toBe(422);
    });

    it.each(['owner', 'credential'])('takes no %s filter on the own list', async (filter) => {
        const { admin } = await twoPeople();

        const passing = await api()
            .get('/account/personal-tokens')
            .set('Authorization', admin.bearer);
        const refused = await api()
            .get('/account/personal-tokens')
            .query({ [filter]: admin.user.id })
            .set('Authorization', admin.bearer);

        expect(passing.status).toBe(200);
        expect(refused.status).toBe(422);
    });
});
