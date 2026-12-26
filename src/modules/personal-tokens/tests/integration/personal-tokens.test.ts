/**
 * @module
 * The own-token routes over the real chain: create (the secret once, the sha256 stored, the
 * rules the caller may give, the expiry, the cap of 50, a fresh session), list, read and revoke,
 * and the same as an administrator: their own list and ids hold only their own tokens.
 */

import { createHash } from 'node:crypto';
import { api, authenticateAsRole } from '@tests/http';
import { setupTestDb } from '@tests/setup-test-db';
import { freezeDate, advanceDate } from '@tests/clock';
import { reauthWindowSeconds } from '@kernel/config';
import { accessService, DEPLOYMENT_TENANT_SLUG } from '@modules/access';
import { DEPLOYMENT_TENANT_ID } from '@kernel/access/tenant';
import { PERMISSION_RULES } from '@kernel/permissions';
import { DAY_MS } from '@domain-primitives/time';
import { userRepository } from '@modules/users/tests/factories';
import { personalTokenRepository } from '../../repository';
import { personalTokenModel } from '../../model';
import { personalTokenFor, personalTokensModule } from '../factories';

jest.mock('@infrastructure/adapters/mailer', () => ({
    ...jest.requireActual<typeof import('@infrastructure/adapters/mailer')>(
        '@infrastructure/adapters/mailer'
    ),
    enqueueEmail: jest.fn(() => Promise.resolve())
}));

setupTestDb();
personalTokensModule.onRegistered?.();

afterEach(() => jest.useRealTimers());

beforeEach(async () => {
    await accessService.ensureTenant(DEPLOYMENT_TENANT_SLUG, 'Personal tokens test site');
});

/** When the stored token was revoked, if it was. */
const revokedAtOf = (id: string) => personalTokenModel.findById(id).then((row) => row?.revokedAt);

/** An expiry this many days from now. */
const ahead = (days: number): string => new Date(Date.now() + days * DAY_MS).toISOString();

/** A body that is valid for a manager, who holds the Note rules. */
const body = (overrides: Record<string, unknown> = {}) => ({
    name: 'notes script',
    permissions: ['read:Note'],
    expiresAt: ahead(7),
    ...overrides
});

describe('POST /account/personal-tokens', () => {
    it('answers the secret once, and stores only its sha256 and its prefix', async () => {
        const { bearer } = await authenticateAsRole('manager');

        const created = await api()
            .post('/account/personal-tokens')
            .set('Authorization', bearer)
            .send(body());

        expect(created.status).toBe(201);
        const secret = created.body.secret as string;
        expect(secret).toMatch(/^pat_[\w-]{8}_[\w-]{43}$/);
        const stored = await personalTokenRepository.findAnyByPrefix(created.body.publicPrefix);
        expect(stored?.hash).toBe(createHash('sha256').update(secret).digest('hex'));
        expect(JSON.stringify(stored?.toObject())).not.toContain(secret);

        const list = await api().get('/account/personal-tokens').set('Authorization', bearer);
        const one = await api()
            .get(`/account/personal-tokens/${created.body.id as string}`)
            .set('Authorization', bearer);
        expect(JSON.stringify([list.body, one.body])).not.toContain(secret);
        expect(one.body).toMatchObject({ status: 'active', actions: { revoke: true } });
        expect(list.body.items.map((row: { id: string }) => row.id)).toEqual([created.body.id]);
    });

    it.each([
        ['in the past', () => ahead(-1)],
        ['more than a year ahead', () => ahead(367)]
    ])('refuses an expiry %s with 422, and an absent one', async (_label, expiresAt) => {
        const { bearer } = await authenticateAsRole('manager');
        const passing = await api()
            .post('/account/personal-tokens')
            .set('Authorization', bearer)
            .send(body());
        expect(passing.status).toBe(201);

        const refused = await api()
            .post('/account/personal-tokens')
            .set('Authorization', bearer)
            .send(body({ expiresAt: expiresAt() }));
        const absent = await api()
            .post('/account/personal-tokens')
            .set('Authorization', bearer)
            .send({ name: 'x', permissions: ['read:Note'] });

        expect(refused.status).toBe(422);
        expect(absent.status).toBe(422);
        expect(await personalTokenModel.countDocuments()).toBe(1);
    });

    it.each([
        ['a rule the caller lacks', 'readAll:Note'],
        ['create:ApiKey', 'create:ApiKey'],
        ['create:PersonalToken', 'create:PersonalToken'],
        ['an invented rule', 'read:Nothing']
    ])('refuses %s with 422 naming it', async (_label, rule) => {
        const { bearer } = await authenticateAsRole('manager');
        const passing = await api()
            .post('/account/personal-tokens')
            .set('Authorization', bearer)
            .send(body());
        expect(passing.status).toBe(201);

        const refused = await api()
            .post('/account/personal-tokens')
            .set('Authorization', bearer)
            .send(body({ permissions: ['read:Note', rule] }));

        expect(refused.status).toBe(422);
        expect(JSON.stringify(refused.body)).toContain(rule);
        expect(await personalTokenModel.countDocuments()).toBe(1);
    });

    it('refuses the 51st live token with 409, and lets one through after a revoke', async () => {
        const { bearer, user } = await authenticateAsRole('manager');
        await personalTokenModel.insertMany(
            Array.from({ length: 50 }, (_unused, index) => ({
                tenant: DEPLOYMENT_TENANT_ID,
                userId: user.id,
                name: `filler ${index}`,
                publicPrefix: `filler${String(index).padStart(2, '0')}`,
                hash: `hash-${index}`,
                permissions: ['read:Note'],
                sessionEpoch: 0,
                expiresAt: new Date(Date.now() + DAY_MS)
            }))
        );

        const refused = await api()
            .post('/account/personal-tokens')
            .set('Authorization', bearer)
            .send(body());
        expect(refused.status).toBe(409);
        expect(refused.body.errors[0].code).toBe('PERSONAL_TOKEN_LIMIT_REACHED');

        const first = await personalTokenModel.findOne({ publicPrefix: 'filler00' });
        const revoked = await api()
            .delete(`/account/personal-tokens/${String(first?._id)}`)
            .set('Authorization', bearer);
        const allowed = await api()
            .post('/account/personal-tokens')
            .set('Authorization', bearer)
            .send(body());

        expect(revoked.status).toBe(204);
        expect(allowed.status).toBe(201);
    });

    it('refuses a session that has not proved itself lately, and a personal token as the caller', async () => {
        freezeDate();
        const { bearer, user } = await authenticateAsRole('manager');
        const made = await personalTokenFor(user.id, ['read:Note']);
        const viaToken = await api()
            .post('/account/personal-tokens')
            .set('Authorization', `Bearer ${made.secret}`)
            .send(body());
        advanceDate((reauthWindowSeconds('critical') + 1) * 1000);

        const stale = await api()
            .post('/account/personal-tokens')
            .set('Authorization', bearer)
            .send(body());

        expect(viaToken.status).toBe(401);
        expect(stale.status).toBe(401);
        expect(stale.body.errors[0].code).toBe('REAUTH_REQUIRED');
        expect(await personalTokenModel.countDocuments()).toBe(1);
    });
});

/** What a creation accepts from this session. */
const optionsFor = (bearer: string) =>
    api().get('/account/personal-tokens/options').set('Authorization', bearer);

describe('GET /account/personal-tokens/options', () => {
    it.each(['customer', 'manager', 'admin'])(
        'offers the %s role exactly the rules the creation accepts',
        async (role) => {
            const { bearer } = await authenticateAsRole(role);
            const everyRule = PERMISSION_RULES.map((rule) => rule.id);

            const options = await optionsFor(bearer);
            const refused = await api()
                .post('/account/personal-tokens')
                .set('Authorization', bearer)
                .send(body({ permissions: everyRule }));

            expect(options.status).toBe(200);
            expect(refused.status).toBe(422);
            const offered = new Set(options.body.permissions as string[]);
            expect((refused.body.errors[0].details.permissions as string[]).toSorted()).toEqual(
                everyRule.filter((id) => !offered.has(id)).toSorted()
            );
        }
    );

    it('offers an administrator a list and a date the creation takes whole', async () => {
        const { bearer } = await authenticateAsRole('admin');
        const options = await optionsFor(bearer);
        expect(options.status).toBe(200);

        const created = await api()
            .post('/account/personal-tokens')
            .set('Authorization', bearer)
            .send({
                name: 'everything',
                permissions: options.body.permissions,
                expiresAt: options.body.maxExpiresAt
            });

        expect(created.status).toBe(201);
    });

    it('offers a customer their own account, sorted, and nothing they may not put on a token', async () => {
        const { bearer } = await authenticateAsRole('customer');

        const options = await optionsFor(bearer);

        expect(options.status).toBe(200);
        const offered = options.body.permissions as string[];
        expect(offered).toEqual(expect.arrayContaining(['read:Account', 'write:Account']));
        expect(offered).not.toContain('create:PersonalToken');
        expect(offered).not.toContain('readAll:Note');
        expect(offered).toEqual(offered.toSorted());
    });

    it('offers a manager without an authenticator app exactly what a customer gets', async () => {
        const customer = await authenticateAsRole('customer');
        const manager = await authenticateAsRole('manager');
        const armed = await optionsFor(manager.bearer);
        await userRepository.updateMany(
            { _id: manager.user.id },
            { $unset: { authenticatorEnabledAt: 1 } }
        );

        const unarmed = await optionsFor(manager.bearer);
        const theirs = await optionsFor(customer.bearer);

        expect([armed.status, unarmed.status, theirs.status]).toEqual([200, 200, 200]);
        expect(armed.body.permissions).not.toEqual(theirs.body.permissions);
        expect(unarmed.body.permissions).toEqual(theirs.body.permissions);
    });

    it('answers a session that has not proved itself lately', async () => {
        freezeDate();
        const { bearer } = await authenticateAsRole('manager');
        advanceDate((reauthWindowSeconds('critical') + 1) * 1000);

        const options = await optionsFor(bearer);

        expect(options.status).toBe(200);
    });
});

describe('another person’s token', () => {
    it('answers 404 on read and revoke, and leaves the row unchanged', async () => {
        const owner = await authenticateAsRole('manager');
        const other = await authenticateAsRole('customer');
        const theirs = await personalTokenFor(owner.user.id, ['read:Note']);
        const ownRead = await api()
            .get(`/account/personal-tokens/${theirs.id}`)
            .set('Authorization', owner.bearer);
        expect(ownRead.status).toBe(200);

        const read = await api()
            .get(`/account/personal-tokens/${theirs.id}`)
            .set('Authorization', other.bearer);
        const revoke = await api()
            .delete(`/account/personal-tokens/${theirs.id}`)
            .set('Authorization', other.bearer);

        expect(read.status).toBe(404);
        expect(revoke.status).toBe(404);
        expect(await revokedAtOf(theirs.id)).toBeUndefined();
    });

    it('is the same for an administrator: their own list holds only their own, and another id is 404', async () => {
        const owner = await authenticateAsRole('manager');
        const admin = await authenticateAsRole('admin');
        const theirs = await personalTokenFor(owner.user.id, ['read:Note']);
        const mine = await personalTokenFor(admin.user.id, ['read:Note']);
        const ownRead = await api()
            .get(`/account/personal-tokens/${mine.id}`)
            .set('Authorization', admin.bearer);
        expect(ownRead.status).toBe(200);

        const list = await api().get('/account/personal-tokens').set('Authorization', admin.bearer);
        const read = await api()
            .get(`/account/personal-tokens/${theirs.id}`)
            .set('Authorization', admin.bearer);
        const revoke = await api()
            .delete(`/account/personal-tokens/${theirs.id}`)
            .set('Authorization', admin.bearer);
        const staff = await api().get('/personal-tokens').set('Authorization', admin.bearer);

        expect(list.body.items.map((row: { id: string }) => row.id)).toEqual([mine.id]);
        expect(read.status).toBe(404);
        expect(revoke.status).toBe(404);
        expect(await revokedAtOf(theirs.id)).toBeUndefined();
        expect(staff.body.items.map((row: { id: string }) => row.id).toSorted()).toEqual(
            [mine.id, theirs.id].toSorted()
        );
    });
});

describe('DELETE /account/personal-tokens/:id', () => {
    it('revokes the caller’s own token, idempotently, and the token stops working', async () => {
        const { bearer, user } = await authenticateAsRole('manager');
        const made = await personalTokenFor(user.id, ['read:Note']);
        const working = await api().get('/notes').set('Authorization', `Bearer ${made.secret}`);
        expect(working.status).toBe(200);

        const first = await api()
            .delete(`/account/personal-tokens/${made.id}`)
            .set('Authorization', bearer);
        const again = await api()
            .delete(`/account/personal-tokens/${made.id}`)
            .set('Authorization', bearer);
        const refused = await api().get('/notes').set('Authorization', `Bearer ${made.secret}`);

        expect(first.status).toBe(204);
        expect(again.status).toBe(204);
        expect(refused.status).toBe(401);
        const row = await api()
            .get(`/account/personal-tokens/${made.id}`)
            .set('Authorization', bearer);
        expect(row.body).toMatchObject({ status: 'revoked', actions: { revoke: false } });
    });
});
