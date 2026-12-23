/**
 * @module
 * The real doors into `account.sessions_revoked`, driven over HTTP: a password change, a reset,
 * logout everywhere and an email change undone each revoke every live token the person made and
 * mail them once; a two-factor change revokes none. A relay that delivers the event twice leaves
 * the token made after the first delivery alone, and mails once.
 */

import { api, authenticateAsRole } from '@tests/http';
import { setupTestDb } from '@tests/setup-test-db';
import { setEnvironment } from '@tests/environment';
import { codeFor } from '@tests/totp';
import { emitDomainEvent, type DomainEventMap } from '@kernel/events';
import { outboxEventModel, settleOutboxNudges } from '@kernel/outbox';
import { ACCOUNT_SESSIONS_REVOKED } from '@modules/account';
import { holdRestoreOpen, plantToken } from '@modules/account/tests/factories';
import { accessService, DEPLOYMENT_TENANT_SLUG } from '@modules/access';
import {
    userRepository,
    PLAIN_PASSWORD,
    REPLACEMENT_PASSWORD
} from '@modules/users/tests/factories';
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
personalTokensModule.onRegistered?.();

beforeEach(async () => {
    setEnvironment({ NODE_MAIL_TRANSPORT: 'log' });
    await accessService.ensureTenant(DEPLOYMENT_TENANT_SLUG, 'Personal tokens test site');
    mockOutbox.length = 0;
});

/** A customer with a login and two live tokens. */
const personWithTwoTokens = async () => {
    const session = await authenticateAsRole('customer');
    const first = await personalTokenFor(session.user.id, ['read:Locale']);
    const second = await personalTokenFor(session.user.id, ['read:Locale']);
    return { ...session, first, second };
};

/** Whether a token still opens a route. */
const works = (secret: string): Promise<boolean> =>
    api()
        .get('/locales')
        .set('Authorization', `Bearer ${secret}`)
        .then((response) => response.status === 200);

/** The wholesale-revoke mails the app queued. */
const revokedMails = () => mockOutbox.filter((mail) => mail.template === 'personal-tokens.revoked');

/** Both tokens work, then `fire` ends the sessions: neither works, and the owner got one mail. */
const expectBothRevoked = async (
    person: Awaited<ReturnType<typeof personWithTwoTokens>>,
    fire: () => Promise<unknown>,
    mailedTo: string = person.user.email
) => {
    expect(await works(person.first.secret)).toBe(true);
    expect(await works(person.second.secret)).toBe(true);
    mockOutbox.length = 0;

    await fire();
    await settleOutboxNudges();

    expect(await works(person.first.secret)).toBe(false);
    expect(await works(person.second.secret)).toBe(false);
    const mails = revokedMails();
    expect(mails).toHaveLength(1);
    expect(mails[0]?.to).toBe(mailedTo);
};

describe('tokens end with the sessions', () => {
    let release: (() => void) | undefined;

    afterEach(() => {
        // A failed case must not leave the held transaction open.
        release?.();
        jest.restoreAllMocks();
    });

    it('a password change revokes every live token and mails the list once', async () => {
        const person = await personWithTwoTokens();

        await expectBothRevoked(person, () =>
            api().post('/account/password').set('Authorization', person.bearer).send({
                currentPassword: PLAIN_PASSWORD,
                password: REPLACEMENT_PASSWORD,
                passwordConfirm: REPLACEMENT_PASSWORD
            })
        );

        expect(String(revokedMails()[0]?.data.body)).toContain('changed your password');
    });

    it('a completed password reset does too', async () => {
        const person = await personWithTwoTokens();
        await plantToken(person.user.id, 'password', 'reset-revokes-tokens', { ttlMs: 3_600_000 });

        await expectBothRevoked(person, () =>
            api().post('/account/password/reset/confirm').send({
                token: 'reset-revokes-tokens',
                password: REPLACEMENT_PASSWORD,
                passwordConfirm: REPLACEMENT_PASSWORD,
                termsAccepted: true
            })
        );
    });

    it('logging out everywhere does too', async () => {
        const person = await personWithTwoTokens();

        await expectBothRevoked(person, () =>
            api().delete('/account/sessions').set('Authorization', person.bearer)
        );
    });

    it('reporting an email change as not theirs does too, and mails the restored address', async () => {
        const person = await personWithTwoTokens();
        await userRepository.updateMany(
            { _id: person.user.id },
            { $set: { previousEmail: 'before@example.com' } }
        );
        await plantToken(person.user.id, 'email-change-undo', 'undo-revokes-tokens', {
            ttlMs: 3_600_000
        });
        const hold = holdRestoreOpen();
        release = hold.release;

        await expectBothRevoked(
            person,
            async () => {
                const pending = api()
                    .post('/account/email-change/undo')
                    .send({ token: 'undo-revokes-tokens' })
                    .then((response) => response);
                await hold.arrived;
                // The mail is fire-and-forget, so counting mails now would be luck; the row is not.
                expect(
                    await outboxEventModel.countDocuments({ name: 'account.sessions_revoked' })
                ).toBe(0);
                hold.release();
                const response = await pending;
                expect(response.status).toBe(204);
            },
            'before@example.com'
        );
    });

    it('a two-factor change revokes none', async () => {
        const person = await personWithTwoTokens();
        expect(await works(person.first.secret)).toBe(true);
        const setup = await api()
            .post('/account/2fa/methods/totp/setup')
            .set('Authorization', person.bearer)
            .send();

        const confirmed = await api()
            .post('/account/2fa/methods/totp/confirm')
            .set('Authorization', person.bearer)
            .send({ code: await codeFor(setup.body.secret as string, 0) });
        await settleOutboxNudges();

        expect(confirmed.status).toBe(200);
        expect(await works(person.first.secret)).toBe(true);
        expect(await works(person.second.secret)).toBe(true);
        expect(revokedMails()).toEqual([]);
    });

    it('delivered twice, leaves the token made after the first delivery alone and mails once', async () => {
        const person = await personWithTwoTokens();
        await api().delete('/account/sessions').set('Authorization', person.bearer);
        await settleOutboxNudges();
        expect(await works(person.first.secret)).toBe(false);
        expect(revokedMails()).toHaveLength(1);
        const replacement = await personalTokenFor(person.user.id, ['read:Locale']);
        expect(await works(replacement.secret)).toBe(true);

        // The relay may deliver the same row again: the very payload it stored.
        const stored = await outboxEventModel.findOne({ name: 'account.sessions_revoked' }).lean();
        // Narrows: the stored row of this very event, which the outbox validated when it wrote it.
        await emitDomainEvent(
            ACCOUNT_SESSIONS_REVOKED,
            stored?.payload as DomainEventMap[typeof ACCOUNT_SESSIONS_REVOKED]
        );

        expect(await works(replacement.secret)).toBe(true);
        expect(await works(person.first.secret)).toBe(false);
        expect(revokedMails()).toHaveLength(1);
        expect(
            await personalTokenModel.findById(replacement.id).then((row) => row?.revokedAt)
        ).toBeUndefined();
    });
});
