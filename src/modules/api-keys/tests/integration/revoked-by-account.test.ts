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
import {
    epochOfAccount,
    plantToken,
    sessionRowsOf,
    SESSION_MODES,
    FRONTEND_ORIGIN,
    fireEndingRoute,
    holdRestoreOpen,
    signInAs
} from '@modules/account/tests/factories';
import { apiKeyModel } from '../../model';
import { apiKeyRepository } from '../../repository';
import { armAuthenticator } from '@tests/authenticator';
import { gated } from '@tests/gate';
import { eventually } from '@tests/eventually';
import { observePort } from '@tests/ports';
import * as auditPort from '@infrastructure/observability/audit';
import { apiKeysAuditActions } from '../../audit';

/** See `tests/support/ports.ts`: the audit port must resolve a plain `jest.fn()` for `observePort`. */
jest.mock('@infrastructure/observability/audit', () =>
    jest.requireActual<typeof import('@tests/ports')>('@tests/ports').auditPortMock()
);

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
const FRONTEND = FRONTEND_ORIGIN;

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
        analyticsConsent: false,
        sessionEpoch: 0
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
    let releaseHeld: (() => void) | undefined;

    afterEach(() => {
        // A failed case must not leave the held transaction open.
        releaseHeld?.();
        jest.restoreAllMocks();
    });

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
        const { bearer, context, secret, user } = await adminWithKey();
        mockOutbox.length = 0;

        await api().delete('/account/sessions').set('Authorization', bearer);
        await settleOutboxNudges();
        expect(await credentialOf(secret)).toBeUndefined();
        // A new login proves itself under the epoch the logout stored.
        const replacementEpoch = await epochOfAccount(user.id);

        const replacement = await mint(
            {
                name: 'ci again',
                permissions: ['read:WebhookSubscription'],
                expiresAt: new Date(Date.now() + 7 * 24 * 3_600_000).toISOString()
            },
            { ...context, sessionEpoch: replacementEpoch }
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

    it('reporting an email change as not theirs revokes them too, and mails the restored address', async () => {
        const { user, secret } = await adminWithKey();
        await userRepository.updateMany(
            { _id: user.id },
            { $set: { previousEmail: 'before@example.com' } }
        );
        await plantToken(user.id, 'email-change-undo', 'undo-revokes-keys', { ttlMs: 3_600_000 });
        const hold = holdRestoreOpen();
        releaseHeld = hold.release;
        const revokedMails = () =>
            mockOutbox.filter((mail) => mail.template === 'api-keys.revoked');
        mockOutbox.length = 0;

        const pending = api()
            .post('/account/email-change/undo')
            .send({ token: 'undo-revokes-keys' })
            .then((response) => response);
        await hold.arrived;
        await settleOutboxNudges();
        expect(revokedMails()).toEqual([]);
        hold.release();
        const response = await pending;
        await settleOutboxNudges();
        // The mail is fire-and-forget: the relay settling does not mean it is queued yet.
        await eventually(() => revokedMails().length > 0);

        expect(response.status).toBe(204);
        expect(await credentialOf(secret)).toBeUndefined();
        expect(revokedMails().map((mail) => mail.to)).toEqual(['before@example.com']);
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

/** What a mint of one key asks for. */
const MINT_BODY = () => ({
    name: 'raced',
    permissions: ['read:WebhookSubscription'],
    expiresAt: new Date(Date.now() + 7 * 24 * 3_600_000).toISOString()
});

/** The causes a key is revoked by: a password change leaves keys alone, so it is not one. */
const CAUSES = ['logout-all', 'password-reset', 'email-change-undo'] as const;

describe.each(SESSION_MODES)('a key made through POST /api-keys, in %s mode', (mode) => {
    beforeEach(() => {
        setEnvironment({
            NODE_SESSION_MODE: mode,
            NODE_CORS_ORIGIN: FRONTEND,
            NODE_MAIL_TRANSPORT: 'log'
        });
    });

    afterEach(() => {
        jest.restoreAllMocks();
    });

    /** An admin with two real sessions: one that mints, one that acts for the owner. */
    const adminWithTwoSessions = async () => {
        const user = await createUser({ verifiedAt: new Date() }, 'admin');
        const maker = await signInAs(user.email, mode);
        const owner = await signInAs(user.email, mode);
        return { user, maker, owner: { id: user.id, email: user.email, headers: owner.headers } };
    };

    describe.each(CAUSES)('while %s lands', (cause) => {
        it('is revoked once the cause has committed and the relay ran, when the old session got in first', async () => {
            const { maker, owner } = await adminWithTwoSessions();
            // The epoch is stored inside the cause's transaction; its commit waits on the gate.
            const hold = gated();
            const bump = userRepository.bumpSessionEpoch.bind(userRepository);
            jest.spyOn(userRepository, 'bumpSessionEpoch').mockImplementationOnce(hold.after(bump));

            const acting = fireEndingRoute(cause, owner);
            await hold.reached;
            // The old session still holds the epoch the account has committed: it mints.
            const made = await api()
                .post('/api-keys')
                .set('Origin', FRONTEND)
                .set(maker.headers)
                .send(MINT_BODY());
            hold.release();
            const actedStatus = await acting;
            await settleOutboxNudges();

            expect(made.status).toBe(201);
            expect(actedStatus).toBeLessThan(300);
            expect(await credentialOf(made.body.secret as string)).toBeUndefined();
        });

        it('is refused with 401 and leaves no row, mail or audit row, when the cause landed before the insert', async () => {
            const { maker, owner } = await adminWithTwoSessions();
            const auditSpy = observePort(auditPort.emitAuditEvent);
            const hold = gated();
            const create = apiKeyRepository.create.bind(apiKeyRepository);
            jest.spyOn(apiKeyRepository, 'create').mockImplementationOnce(hold.before(create));
            mockOutbox.length = 0;

            const minting = api()
                .post('/api-keys')
                .set('Origin', FRONTEND)
                .set(maker.headers)
                .send({ ...MINT_BODY(), name: 'late' })
                .then((response) => response);
            await hold.reached;
            const actedStatus = await fireEndingRoute(cause, owner);
            await settleOutboxNudges();
            mockOutbox.length = 0;
            auditSpy.mockClear();
            hold.release();
            const answer = await minting;

            expect(actedStatus).toBeLessThan(300);
            expect(answer.status).toBe(401);
            expect(answer.body).not.toHaveProperty('secret');
            expect(await apiKeyModel.countDocuments({ name: 'late' })).toBe(0);
            expect(mockOutbox.filter((mail) => mail.template === 'api-keys.minted')).toEqual([]);
            expect(auditSpy).not.toHaveBeenCalledWith(
                expect.objectContaining({ action: apiKeysAuditActions.ADMIN_API_KEY_MINTED })
            );
        });
    });
});

describe('what the epoch mark does to a key', () => {
    it('leaves a key made before a password change working, as before', async () => {
        const { bearer, secret } = await adminWithKey();

        const changed = await api().post('/account/password').set('Authorization', bearer).send({
            currentPassword: PLAIN_PASSWORD,
            password: REPLACEMENT_PASSWORD,
            passwordConfirm: REPLACEMENT_PASSWORD
        });
        await settleOutboxNudges();

        expect(changed.status).toBe(200);
        expect(await credentialOf(secret)).toBeDefined();
    });

    it('revokes a key that carries no mark at the next logout everywhere', async () => {
        const { bearer, secret } = await adminWithKey();
        await apiKeyModel.updateMany({}, { $unset: { sessionEpoch: '' } });

        await api().delete('/account/sessions').set('Authorization', bearer);
        await settleOutboxNudges();

        expect(await credentialOf(secret)).toBeUndefined();
    });

    it('never puts the mark in the answer', async () => {
        const { context } = await adminWithKey();

        const made = await mint({ ...MINT_BODY(), name: 'quiet' }, context);

        expect(made.success).toBe(true);
        expect(JSON.stringify(made.data)).not.toContain('sessionEpoch');
        const stored = await apiKeyModel.findOne({ name: 'quiet' }).lean();
        expect(stored?.sessionEpoch).toBe(0);
    });
});
