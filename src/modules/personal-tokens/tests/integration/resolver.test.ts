/**
 * @module
 * The `pat_…` resolver over the real chain, on `GET /webhooks/subscriptions` with a manager's token
 * (an authenticator app armed, `read:WebhookSubscription`). Every case sends a passing call first
 * with the same token, so a refusal proves the change and not a token that never worked.
 */

import { api } from '@tests/http';
import { setupTestDb } from '@tests/setup-test-db';
import { eventually } from '@tests/eventually';
import { armAuthenticator } from '@tests/authenticator';
import { callerContextAs } from '@tests/callers';
import { advanceDate, freezeDate } from '@tests/clock';
import { createUser, userRepository } from '@modules/users/tests/factories';
import { accessService } from '@modules/access';
import { DEPLOYMENT_TENANT_ID } from '@kernel/access/tenant';
import { auditLogService } from '@modules/audit-logs';
import { DAY_MS } from '@domain-primitives/time';
import { resolveCredential } from '@kernel/authentication';
import { personalTokenModel } from '../../model';
import { displayIdOf } from '../../credentials';
import { personalTokenFor, personalTokensModule } from '../factories';

setupTestDb();
personalTokensModule.onRegistered?.();

afterEach(() => jest.useRealTimers());

/** A manager with an app armed, and a token holding the webhook read rule. */
const managersToken = async () => {
    const user = await createUser({ verifiedAt: new Date() }, 'manager');
    await armAuthenticator(user.id);
    const token = await personalTokenFor(user.id, ['read:WebhookSubscription']);
    return { user, token };
};

/** The call every case makes. */
const listWebhooks = (secret: string) =>
    api().get('/webhooks/subscriptions').set('Authorization', `Bearer ${secret}`);

/** The status the call answers. */
const statusOf = (secret: string) => listWebhooks(secret).then((response) => response.status);

/** Stored audit rows naming the token as the actor. */
const auditRowsOf = (publicPrefix: string) =>
    auditLogService
        .search({ credential: `pat_${publicPrefix}` })
        .then((page) => page.meta.totalItems);

/**
 * Waits until the audit writes of the calls so far have landed: one more call, from a live token
 * with no webhook rule, is refused 403 and leaves a stored row. A count of zero read before that
 * row is there would pass whatever the earlier refusal did.
 */
const afterAuditWritesLand = async (ownerId: string): Promise<void> => {
    const bystander = await personalTokenFor(ownerId, ['read:Locale']);
    expect(await statusOf(bystander.secret)).toBe(403);
    await eventually(async () => (await auditRowsOf(bystander.publicPrefix)) > 0);
    expect(await auditRowsOf(bystander.publicPrefix)).toBeGreaterThan(0);
};

describe('a personal token over the real chain', () => {
    it('is refused past its expiry, and a refusal leaves no stored audit row', async () => {
        freezeDate();
        const { user, token } = await managersToken();
        expect(await statusOf(token.secret)).toBe(200);

        advanceDate(8 * DAY_MS);
        const refused = await listWebhooks(token.secret);
        await afterAuditWritesLand(user.id);

        expect(refused.status).toBe(401);
        expect(await auditRowsOf(token.publicPrefix)).toBe(0);
    });

    it('is refused once revoked, and a refusal leaves no stored audit row', async () => {
        const { user, token } = await managersToken();
        expect(await statusOf(token.secret)).toBe(200);

        await personalTokenModel.updateOne({ _id: token.id }, { $set: { revokedAt: new Date() } });
        const refused = await listWebhooks(token.secret);
        await afterAuditWritesLand(user.id);

        expect(refused.status).toBe(401);
        expect(await auditRowsOf(token.publicPrefix)).toBe(0);
    });

    it.each([
        ['banned', { active: false }],
        ['removed', { deletedAt: new Date() }]
    ])(
        'is refused as suspended while its owner is %s, and works again after',
        async (_state, change) => {
            const { user, token } = await managersToken();
            expect(await statusOf(token.secret)).toBe(200);

            await userRepository.updateMany({ _id: user.id }, { $set: change });
            const refused = await listWebhooks(token.secret);
            await userRepository.updateMany(
                { _id: user.id },
                { $set: { active: true }, $unset: { deletedAt: 1 } }
            );
            const back = await listWebhooks(token.secret);

            expect(refused.status).toBe(401);
            expect(back.status).toBe(200);
        }
    );

    it('answers 401 for an owner waiting for deletion', async () => {
        const { user, token } = await managersToken();
        expect(await statusOf(token.secret)).toBe(200);

        await userRepository.updateMany(
            { _id: user.id },
            { $set: { deletedAt: new Date(), purgeAt: new Date(Date.now() + 14 * DAY_MS) } }
        );

        expect(await statusOf(token.secret)).toBe(401);
    });

    it('loses the rule on the very next call when its owner is demoted', async () => {
        const { user, token } = await managersToken();
        expect(await statusOf(token.secret)).toBe(200);

        await accessService.revokeRole(
            user.id,
            DEPLOYMENT_TENANT_ID,
            'tenant',
            callerContextAs('admin')
        );
        const refused = await listWebhooks(token.secret);

        expect(refused.status).toBe(403);
    });

    it('loses a staff rule while its owner has no authenticator app', async () => {
        const { user, token } = await managersToken();
        expect(await statusOf(token.secret)).toBe(200);

        await userRepository.updateMany(
            { _id: user.id },
            { $unset: { authenticatorEnabledAt: 1 } }
        );
        const refused = await listWebhooks(token.secret);

        expect(refused.status).toBe(403);
    });

    it('stamps its own last use and never its owner’s activity', async () => {
        const { user, token } = await managersToken();
        const idleSince = new Date('2026-01-01T00:00:00.000Z');
        await userRepository.updateMany({ _id: user.id }, { $set: { lastActiveAt: idleSince } });

        expect(await statusOf(token.secret)).toBe(200);
        await eventually(() =>
            personalTokenModel.findById(token.id).then((row) => row?.lastUsedAt !== undefined)
        );

        const owner = await userRepository.findById(user.id);
        expect(owner?.lastActiveAt).toEqual(idleSince);
    });

    it('refuses a pat_ value that is not a token, naming nothing', async () => {
        const { token } = await managersToken();
        expect(await statusOf(token.secret)).toBe(200);

        const wrongSecret = `${token.secret.slice(0, 13)}${'x'.repeat(43)}`;
        const unknown = 'pat_abcdefgh_' + 'y'.repeat(43);

        expect(await statusOf(wrongSecret)).toBe(401);
        expect(await statusOf(unknown)).toBe(401);
        expect(await statusOf('pat_short')).toBe(401);
    });
});

describe('what resolveCredential answers for a pat_ token', () => {
    it('answers the owner, the token’s rules and its display id for a live token', async () => {
        const { user, token } = await managersToken();

        const resolved = await resolveCredential('personal_token', token.secret);

        expect(resolved).toEqual({
            ok: {
                kind: 'personal_token',
                owner: expect.objectContaining({ id: user.id, authTime: 0, amr: [] }),
                permissions: ['read:WebhookSubscription'],
                credentialId: displayIdOf(token.publicPrefix)
            }
        });
    });

    it.each([
        ['banned', { active: false }],
        ['removed', { deletedAt: new Date() }],
        ['waiting for deletion', { deletedAt: new Date(), purgeAt: new Date(Date.now() + DAY_MS) }]
    ])('answers suspended, naming the token, while its owner is %s', async (_state, change) => {
        const { user, token } = await managersToken();
        await userRepository.updateMany({ _id: user.id }, { $set: change });

        expect(await resolveCredential('personal_token', token.secret)).toEqual({
            miss: 'suspended',
            credentialId: displayIdOf(token.publicPrefix)
        });
    });

    it('answers revoked and expired, naming the token', async () => {
        const revoked = await managersToken();
        const expired = {
            token: await personalTokenFor(revoked.user.id, ['read:WebhookSubscription'])
        };
        await personalTokenModel.updateOne(
            { _id: revoked.token.id },
            { $set: { revokedAt: new Date() } }
        );
        await personalTokenModel.updateOne(
            { _id: expired.token.id },
            { $set: { expiresAt: new Date(Date.now() - 1000) } }
        );

        expect(await resolveCredential('personal_token', revoked.token.secret)).toEqual({
            miss: 'revoked',
            credentialId: displayIdOf(revoked.token.publicPrefix)
        });
        expect(await resolveCredential('personal_token', expired.token.secret)).toEqual({
            miss: 'expired',
            credentialId: displayIdOf(expired.token.publicPrefix)
        });
    });

    it('names nothing for a wrong secret on a revoked prefix', async () => {
        const { token } = await managersToken();
        await personalTokenModel.updateOne({ _id: token.id }, { $set: { revokedAt: new Date() } });
        const wrongSecret = `${token.secret.slice(0, 13)}${'x'.repeat(43)}`;

        expect(await resolveCredential('personal_token', wrongSecret)).toEqual({
            miss: 'invalid_signature'
        });
    });

    it('stamps lastUsedAt at most once a minute', async () => {
        const { token } = await managersToken();
        const stampMsOf = () =>
            personalTokenModel.findById(token.id).then((row) => row?.lastUsedAt?.getTime() ?? 0);
        const stampOf = () => personalTokenModel.findById(token.id).then((row) => row?.lastUsedAt);

        await resolveCredential('personal_token', token.secret);
        await eventually(async () => (await stampOf()) !== undefined);
        const first = await stampOf();
        await resolveCredential('personal_token', token.secret);
        // A resolve inside the minute writes nothing: wait for a write that would have landed.
        await new Promise((resolve) => setTimeout(resolve, 150));
        expect(await stampOf()).toEqual(first);

        const longAgo = new Date(Date.now() - 2 * 60_000);
        await personalTokenModel.updateOne({ _id: token.id }, { $set: { lastUsedAt: longAgo } });
        await resolveCredential('personal_token', token.secret);
        await eventually(async () => (await stampMsOf()) > longAgo.getTime());
        expect(await stampMsOf()).toBeGreaterThan(longAgo.getTime());
    });
});
