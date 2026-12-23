/**
 * @module
 * A key outlives its owner's changes: each `users` event the module hears leaves the key's state
 * as it was (working, or `suspended` on a ban) and tells every armed key manager, never the owner,
 * to replace it. A role change that keeps every rule of the key tells nobody.
 */

import { setupTestDb } from '@tests/setup-test-db';
import { TEST_TENANT_ID, callerContextAs } from '@tests/callers';
import { armAuthenticator } from '@tests/authenticator';
import { credentialOf } from '@tests/credentials';
import type { TenantCallerContext } from '@types';
import { logger } from '@infrastructure/adapters/logger';
import { keysInScope } from '@kernel/permissions';
import { resolveCredential } from '@kernel/authentication';
import { registerModules } from '@kernel/registry';
import { resetDomainEvents, emitDomainEvent } from '@kernel/events';
import { accessService } from '@modules/access';
import { seedMembership } from '@modules/access/tests/factories';
import { userRepository } from '@modules/users/tests/factories';
import {
    USER_DEACTIVATED,
    USER_DELETION_SCHEDULED,
    USER_REMOVED,
    USER_ROLE_CHANGED
} from '@modules/users';
import apiKeysModule from '@modules/api-keys/module';
import { mint } from '@modules/api-keys/services/api-keys';
import { enabledModules } from '../../../../modules';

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

apiKeysModule.onRegistered?.();

beforeEach(() => {
    mockOutbox.length = 0;
    resetDomainEvents();
    registerModules(enabledModules);
});

/** A valid expiry for a mint: a week out, well inside the one-year ceiling. */
const IN_A_WEEK = new Date(Date.now() + 7 * 24 * 3_600_000).toISOString();

/** The replace mails queued so far. */
const replaceMails = () => mockOutbox.filter((mail) => mail.template === 'api-keys.replace');

/** Polls until `done` holds, up to two seconds: the mails are fire-and-forget. */
const eventually = async (done: () => boolean): Promise<void> => {
    for (let attempt = 0; attempt < 40 && !done(); attempt++)
        await new Promise((resolve) => setTimeout(resolve, 50));
};

/** A real account, an armed admin: the owner or a key manager. */
const armedAdmin = async (id: string) => {
    const user = await userRepository.create({ email: `${id}@example.com`, username: id });
    await seedMembership(String(user._id), TEST_TENANT_ID, 'tenant', 'admin');
    await armAuthenticator(String(user._id));
    return String(user._id);
};

/** An armed-admin owner holding one live key, and one armed-admin key manager. */
const ownerWithKey = async (id: string) => {
    const ownerId = await armedAdmin(`${id}-owner`);
    await armedAdmin(`${id}-manager`);
    const context: TenantCallerContext = {
        caller: {
            id: ownerId,
            tenantId: TEST_TENANT_ID,
            scope: 'tenant',
            permissions: keysInScope('admin', 'tenant', 'customer'),
            unrestricted: false,
            system: false
        },
        analyticsConsent: false,
        sessionEpoch: 0
    };
    const minted = await mint(
        { name: 'program', permissions: ['read:WebhookSubscription'], expiresAt: IN_A_WEEK },
        context
    );
    if (!minted.data) throw new Error('setup failed: mint was refused');
    mockOutbox.length = 0;
    return { ownerId, secret: minted.data.secret, managerMail: `${id}-manager@example.com` };
};

describe('the owner is demoted', () => {
    it('mails each armed key manager once, and the key still works', async () => {
        const { ownerId, secret, managerMail } = await ownerWithKey('demoted');
        await accessService.revokeRole(ownerId, TEST_TENANT_ID, 'tenant', callerContextAs('admin'));

        await emitDomainEvent(USER_ROLE_CHANGED, { userId: ownerId });
        await eventually(() => replaceMails().length > 0);

        expect(replaceMails().map((mail) => mail.to)).toEqual([managerMail]);
        expect(String(replaceMails()[0].data.body)).toContain('no longer holds every permission');
        const resolved = await credentialOf(secret);
        expect(resolved?.caller.permissions).toContain('read:WebhookSubscription');
    });

    it('mails nobody when the owner still holds every rule of the key', async () => {
        const { ownerId } = await ownerWithKey('still-admin');

        await emitDomainEvent(USER_ROLE_CHANGED, { userId: ownerId });
        await eventually(() => replaceMails().length > 0);

        expect(replaceMails()).toHaveLength(0);
    });
});

describe('the owner leaves', () => {
    it('suspends the key of a banned owner and mails the managers', async () => {
        const { ownerId, secret, managerMail } = await ownerWithKey('banned');
        await userRepository.updateMany({ _id: ownerId }, { active: false });

        await emitDomainEvent(USER_DEACTIVATED, { userId: ownerId });
        await eventually(() => replaceMails().length > 0);

        expect(replaceMails().map((mail) => mail.to)).toEqual([managerMail]);
        expect(await resolveCredential('api_key', secret)).toMatchObject({ miss: 'suspended' });
    });

    it.each([
        [
            USER_DELETION_SCHEDULED,
            { deletedAt: new Date(), deletedBy: 'owner' },
            'asked for its deletion'
        ],
        [USER_REMOVED, { deletedAt: new Date() }, 'was removed']
    ] as const)(
        'keeps the key working on %s and mails the managers',
        async (event, change, text) => {
            const { ownerId, secret, managerMail } = await ownerWithKey(`leaves-${event}`);
            await userRepository.updateMany({ _id: ownerId }, change);

            await emitDomainEvent(event, { userId: ownerId });
            await eventually(() => replaceMails().length > 0);

            expect(replaceMails().map((mail) => mail.to)).toEqual([managerMail]);
            expect(String(replaceMails()[0].data.body)).toContain(text);
            expect(await credentialOf(secret)).toBeDefined();
        }
    );

    it('logs a warning naming the key when nobody is left to tell', async () => {
        const ownerId = await armedAdmin('alone-owner');
        const minted = await mint(
            { name: 'program', permissions: ['read:WebhookSubscription'], expiresAt: IN_A_WEEK },
            {
                caller: {
                    id: ownerId,
                    tenantId: TEST_TENANT_ID,
                    scope: 'tenant',
                    permissions: keysInScope('admin', 'tenant', 'customer'),
                    unrestricted: false,
                    system: false
                },
                analyticsConsent: false,
                sessionEpoch: 0
            }
        );
        if (!minted.data) throw new Error('setup failed: mint was refused');
        const warn = jest.spyOn(logger, 'warn').mockImplementation(() => logger);
        mockOutbox.length = 0;

        await emitDomainEvent(USER_REMOVED, { userId: ownerId });

        expect(replaceMails()).toHaveLength(0);
        expect(warn).toHaveBeenCalledWith(expect.objectContaining({ apiKeyId: minted.data.id }));
    });
});
