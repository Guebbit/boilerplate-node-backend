/**
 * @module
 * The real doors into `account.sessions_revoked`: logout everywhere and a password reset, driven
 * over HTTP, each taking the keys the person minted with them. A key waits out a scheduled
 * deletion of its owner instead: only a ban suspends it. The event handling itself is covered
 * in `api-keys.contract.test.ts`; this proves `account` actually emits it where the epoch moves.
 */

import { api } from '@tests/http';
import { cookieHeader } from '@tests/cookies';
import { setupTestDb } from '@tests/setup-test-db';
import { setEnvironment } from '@tests/environment';
import { credentialOf } from '@tests/credentials';
import apiKeysModule from '@modules/api-keys/module';
import { mint } from '@modules/api-keys/services/api-keys';
import {
    createUser,
    userRepository,
    PLAIN_PASSWORD,
    REPLACEMENT_PASSWORD
} from '@modules/users/tests/factories';
import { emitDomainEvent, type DomainEventMap } from '@kernel/events';
import { outboxEventModel, settleOutboxNudges } from '@kernel/outbox';
import { ACCOUNT_SESSIONS_REVOKED } from '@modules/account';
import { DEPLOYMENT_TENANT_ID } from '@kernel/access/tenant';
import { permissionsOfRole } from '@kernel/permissions';
import type { TenantCallerContext } from '@types';
import { plantToken, sessionRowsOf } from '@modules/account/tests/factories';
import { armAuthenticator } from '@tests/authenticator';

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

// Installs the credential resolver, as a real boot does once the module is enabled.
apiKeysModule.onRegistered?.();

beforeEach(() => {
    setEnvironment({ NODE_MAIL_TRANSPORT: 'log', NODE_CORS_ORIGIN: FRONTEND });
});

/** The one allowed frontend origin of this file. */
const FRONTEND = 'https://app.example';

/** An admin who has minted one live credential: the user, a login bearer, the key's secret. */
const adminWithKey = async () => {
    const user = await createUser({ verifiedAt: new Date() }, 'admin');
    const context: TenantCallerContext = {
        caller: {
            id: user.id,
            tenantId: DEPLOYMENT_TENANT_ID,
            scope: 'tenant',
            permissions: permissionsOfRole('admin'),
            unrestricted: false,
            system: false
        },
        analyticsConsent: false
    };
    const minted = await mint(
        {
            name: 'ci',
            permissions: ['read:WebhookSubscription'],
            expiresAt: new Date(Date.now() + 7 * 24 * 3_600_000).toISOString()
        },
        context
    );
    const login = await api()
        .post('/account/login')
        .send({ email: user.email, password: PLAIN_PASSWORD });
    return {
        user,
        context,
        bearer: `Bearer ${login.body.token as string}`,
        secret: minted.data?.secret ?? ''
    };
};

describe('keys end with the sessions that may be compromised', () => {
    it('logging out everywhere revokes the keys the person minted, and the key managers are asked to replace them', async () => {
        const { bearer, secret } = await adminWithKey();
        const manager = await createUser(
            { email: 'key-manager@example.com', username: 'key-manager' },
            'admin'
        );
        await armAuthenticator(manager.id);
        expect(await credentialOf(secret)).toBeDefined();
        mockOutbox.length = 0;

        const response = await api().delete('/account/sessions').set('Authorization', bearer);

        // The event rides the outbox: the relay delivers it right after the commit.
        await settleOutboxNudges();

        expect(response.status).toBe(204);
        expect(await credentialOf(secret)).toBeUndefined();
        const replace = mockOutbox.filter((mail) => mail.template === 'api-keys.replace');
        expect(replace.map((mail) => mail.to)).toEqual(['key-manager@example.com']);
        expect(String(replace[0].data.body)).toContain('may be compromised');
    });

    it('delivered twice, it leaves the replacement the person made after the first delivery alone, and mails once', async () => {
        const { bearer, context, secret } = await adminWithKey();
        mockOutbox.length = 0;

        await api().delete('/account/sessions').set('Authorization', bearer);
        await settleOutboxNudges();
        expect(await credentialOf(secret)).toBeUndefined();

        const replacement = await mint(
            {
                name: 'ci again',
                permissions: ['read:WebhookSubscription'],
                expiresAt: new Date(Date.now() + 7 * 24 * 3_600_000).toISOString()
            },
            context
        );
        const replacementSecret = replacement.data?.secret ?? '';
        expect(await credentialOf(replacementSecret)).toBeDefined();
        mockOutbox.length = 0;

        // The relay may deliver the same row again: the very payload it stored.
        const stored = await outboxEventModel.findOne({ name: 'account.sessions_revoked' }).lean();
        // Narrows: the stored row of this very event, which the outbox validated when it wrote it.
        await emitDomainEvent(
            ACCOUNT_SESSIONS_REVOKED,
            stored?.payload as DomainEventMap[typeof ACCOUNT_SESSIONS_REVOKED]
        );

        expect(await credentialOf(replacementSecret)).toBeDefined();
        expect(await credentialOf(secret)).toBeUndefined();
        expect(mockOutbox.filter((mail) => mail.template === 'api-keys.revoked')).toEqual([]);
    });

    it('a completed password reset revokes them too', async () => {
        const { user, secret } = await adminWithKey();
        await plantToken(user.id, 'password', 'reset-revokes-keys', { ttlMs: 3_600_000 });

        const response = await api().post('/account/password/reset/confirm').send({
            token: 'reset-revokes-keys',
            password: REPLACEMENT_PASSWORD,
            passwordConfirm: REPLACEMENT_PASSWORD,
            termsAccepted: true
        });

        // The event rides the outbox: the relay delivers it right after the commit.
        await settleOutboxNudges();

        expect(response.status).toBe(204);
        expect(await credentialOf(secret)).toBeUndefined();
    });

    it('reporting an email change as not theirs revokes them too', async () => {
        const { user, secret } = await adminWithKey();
        await userRepository.updateMany(
            { _id: user.id },
            { $set: { previousEmail: 'before@example.com' } }
        );
        await plantToken(user.id, 'email-change-undo', 'undo-revokes-keys', { ttlMs: 3_600_000 });

        const response = await api()
            .post('/account/email-change/undo')
            .send({ token: 'undo-revokes-keys' });
        await settleOutboxNudges();

        expect(response.status).toBe(204);
        expect(await credentialOf(secret)).toBeUndefined();
    });

    it('a replayed refresh token signs every device out but leaves the keys alone', async () => {
        const { user, secret } = await adminWithKey();
        const login = await api()
            .post('/account/login')
            .send({ email: user.email, password: PLAIN_PASSWORD });
        const stale = cookieHeader(login, '__Host-session');
        await api().post('/account/refresh').set('Origin', FRONTEND).set('Cookie', stale);
        // No grace left: the swapped-away token now reads as theft, not as a second tab.
        setEnvironment({ NODE_TOKEN_ROTATION_GRACE_MS: '0' });

        const replay = await api()
            .post('/account/refresh')
            .set('Origin', FRONTEND)
            .set('Cookie', stale);
        await settleOutboxNudges();

        expect(replay.status).toBe(401);
        expect(await sessionRowsOf(user.id)).toEqual([]);
        /**
         * A key belongs to a deliberate act, not to a browser: only the owner's "log out
         * everywhere", a reset or an undo ends it, since a thief of one refresh token is no proof
         * the key was seen.
         */
        expect(await credentialOf(secret)).toBeDefined();
    });

    it('an ordinary password change does not: the owner proved the current password', async () => {
        const { bearer, secret } = await adminWithKey();

        const response = await api().post('/account/password').set('Authorization', bearer).send({
            currentPassword: PLAIN_PASSWORD,
            password: REPLACEMENT_PASSWORD,
            passwordConfirm: REPLACEMENT_PASSWORD
        });
        // The change announces `account.sessions_revoked`; the keys' subscriber ignores that reason.
        await settleOutboxNudges();

        expect(response.status).toBe(200);
        expect(await credentialOf(secret)).toBeDefined();
    });
});

describe('keys wait out a scheduled account deletion', () => {
    it('keep working while the owner waits for it, and after it is restored', async () => {
        const { user, bearer, secret } = await adminWithKey();

        const scheduled = await api().delete('/account').set('Authorization', bearer);
        await settleOutboxNudges();

        // Not suspended, not revoked: only a ban switches a key off.
        expect(scheduled.status).toBe(202);
        expect(await credentialOf(secret)).toBeDefined();

        await plantToken(user.id, 'account-restore', 'restore-leaves-keys-working');
        const restored = await api()
            .post('/account/restore')
            .send({ token: 'restore-leaves-keys-working' });

        expect(restored.status).toBe(204);
        expect(await credentialOf(secret)).toBeDefined();
    });
});
